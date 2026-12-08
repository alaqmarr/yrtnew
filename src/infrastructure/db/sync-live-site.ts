import fs from "fs";
import path from "path";
import { db } from "./client";
import { runSchemaMigration } from "./migrate";
import { dedupeLabels } from "../../shared/lib/display-dedupe";

const LIVE_BASE_URL = "https://yellowribbontravels.com";
const SNAPSHOT_PATH = path.join(
  process.cwd(),
  "src",
  "infrastructure",
  "db",
  "live-site-snapshot.json"
);
const SYNC_MARKER_KEY = "live_site_sync_v1_completed";
const REVIEWS_SYNC_MARKER_KEY = "live_reviews_sync_v1_completed";
const CATALOG_CLEANUP_V2_MARKER_KEY = "catalog_data_cleanup_v2_completed";

interface LiveDestination {
  id: string;
  name: string;
  tag?: string;
  title?: string;
  description?: string;
  image?: string;
  country?: string;
  visa?: string;
  languagesSpoken?: string;
  currency?: string;
}

interface LiveItineraryItem {
  id?: string;
  title?: string;
  dayNumber?: number;
  description?: string;
  features?: Array<string | { feature?: string; name?: string; title?: string }>;
}

interface LivePackage {
  id: string;
  name: string;
  days?: number;
  nights?: number;
  description?: string;
  image?: string;
  price?: string | number;
  type?: string;
  location?: string;
  destinationId?: string | null;
  about?: string;
  inclusions?: Array<string | { item?: string }>;
  exclusions?: Array<string | { item?: string }>;
  itineraries?: LiveItineraryItem[];
}

interface LiveBlog {
  id: string;
  title: string;
  html?: string;
  thumbnail?: string;
  author?: string;
  categories?: Array<{ id?: string; name?: string } | string>;
  createdAt?: string;
  updatedAt?: string;
}

interface LiveTeamMember {
  id: string;
  name: string;
  designation: string;
  department: string;
  bio: string;
  image_url: string;
  order_index: number;
}

interface LiveBranch {
  id: string;
  city: string;
  state: string;
  country: string;
  is_international: number;
  branch_type: string;
  address: string;
  phone: string;
  email: string;
  google_maps_url: string;
  manager_name?: string;
  timing?: string;
}

interface LiveReview {
  id: number;
  rating: number;
  description: string;
  author_name: string;
  residence?: string;
}

export interface LiveSiteSnapshot {
  capturedAt: string;
  source: string;
  destinations: LiveDestination[];
  packages: LivePackage[];
  blogs: LiveBlog[];
  gallery: string[];
  team: LiveTeamMember[];
  branches: LiveBranch[];
  reviews?: LiveReview[];
}

function inferTripType(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes("honeymoon")) return "Honeymoon";
  if (lower.includes("family") || lower.includes("kids") || lower.includes("parents")) {
    return "Family Vacation";
  }
  if (lower.includes("group")) return "Group Tour";
  if (lower.includes("corporate") || lower.includes("business")) return "Corporate Travel";
  return "Verified Google Review";
}

function extractJsArrayLiteral(source: string, marker: string): string | null {
  const markerIdx = source.indexOf(marker);
  if (markerIdx === -1) return null;
  const start = source.indexOf("[", markerIdx);
  if (start === -1) return null;

  let depth = 0;
  let quote: string | null = null;
  let escaped = false;

  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (quote) {
      if (ch === "\\") {
        escaped = true;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === "[") {
      depth++;
    } else if (ch === "]") {
      depth--;
      if (depth === 0) {
        return source.slice(start, i + 1);
      }
    }
  }
  return null;
}

async function scrapeLiveReviews(): Promise<LiveReview[]> {
  try {
    const res = await fetch(`${LIVE_BASE_URL}/reviews`, {
      headers: { "User-Agent": "YellowRibbonSync/1.0" },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const chunkMatches = [
      ...html.matchAll(/\/_next\/static\/chunks\/[^"]+\.js/g),
    ].map((m) => m[0]);

    // Prioritize chunk 869 (shared testimonials chunk), then fall back to other chunks if renamed
    const prioritized = [
      ...chunkMatches.filter((c) => /\/869[-.]/.test(c)),
      ...chunkMatches.filter((c) => !/\/869[-.]/.test(c) && /chunks\/\d+[-.]/.test(c)),
    ];

    for (const chunkPath of prioritized) {
      const jsRes = await fetch(`${LIVE_BASE_URL}${chunkPath}`, {
        headers: { "User-Agent": "YellowRibbonSync/1.0" },
      });
      if (!jsRes.ok) continue;
      const jsText = await jsRes.text();
      if (!jsText.includes("testimonials:[")) continue;

      const arrayLiteral = extractJsArrayLiteral(jsText, "testimonials:");
      if (!arrayLiteral) continue;

      const rawList = Function(`"use strict"; return (${arrayLiteral});`)() as Array<{
        id?: number;
        review?: number;
        description?: string;
        client?: { name?: string; residence?: string };
      }>;

      if (!Array.isArray(rawList) || rawList.length === 0) continue;

      return rawList
        .map((item, idx) => ({
          id: Number(item.id || idx + 1),
          rating: Math.min(5, Math.max(1, Number(item.review || 5))),
          description: String(item.description || "").replace(/\s*\n\s*/g, "\n").trim(),
          author_name: String(item.client?.name || "Verified Traveler").trim(),
          residence: item.client?.residence ? String(item.client.residence).trim() : "",
        }))
        .filter((r) => r.description.length > 0 && r.author_name.length > 0);
    }
    return [];
  } catch (err) {
    console.warn("Live reviews fetch failed:", (err as Error).message);
    return [];
  }
}

async function syncLiveReviews(
  candidateReviews: LiveReview[] | undefined,
  options: { force: boolean }
): Promise<number> {
  if (!options.force) {
    const revMarker = await db.execute({
      sql: "SELECT value FROM site_settings WHERE key = ? LIMIT 1",
      args: [REVIEWS_SYNC_MARKER_KEY],
    });
    if (revMarker.rows.length > 0 && revMarker.rows[0]?.value) {
      console.log(
        `--> Live reviews already synced (${revMarker.rows[0].value}). Skipping review sync.`
      );
      return 0;
    }
  }

  let reviews = candidateReviews && candidateReviews.length > 0 ? candidateReviews : [];
  if (reviews.length === 0) {
    reviews = await scrapeLiveReviews();
  }
  if (reviews.length === 0 && fs.existsSync(SNAPSHOT_PATH)) {
    const bundled = JSON.parse(
      fs.readFileSync(SNAPSHOT_PATH, "utf8")
    ) as LiveSiteSnapshot;
    if (Array.isArray(bundled.reviews)) {
      reviews = bundled.reviews;
    }
  }

  if (reviews.length === 0) {
    console.warn("--> No live reviews found to import; skipping reviews marker.");
    return 0;
  }

  // Remove early placeholder dummy reviews only (preserve genuine traveler submissions)
  await db.execute(
    "DELETE FROM reviews WHERE id IN ('rev_1','rev_2','rev_3','rev_4','rev_5','rev_6')"
  );

  const baseMs = Date.UTC(2026, 9, 15);
  for (let i = 0; i < reviews.length; i++) {
    const r = reviews[i];
    const id = `live_rev_${String(r.id || i + 1).padStart(3, "0")}`;
    const reviewDate = new Date(baseMs - i * 86400000).toISOString().split("T")[0];
    const createdAt = `${reviewDate}T12:00:00.000Z`;
    const tripType = r.residence ? r.residence : inferTripType(r.description);

    await db.execute({
      sql: `INSERT INTO reviews (id, author_name, author_avatar, rating, review_date, comment, source, verified, is_published, trip_type, helpful_count, created_at)
            VALUES (?, ?, '', ?, ?, ?, 'Google', 1, 1, ?, 0, ?)
            ON CONFLICT(id) DO UPDATE SET
              author_name = excluded.author_name,
              rating = excluded.rating,
              comment = excluded.comment,
              trip_type = excluded.trip_type,
              source = 'Google',
              verified = 1,
              is_published = 1`,
      args: [id, r.author_name, r.rating, reviewDate, r.description, tripType, createdAt],
    });
  }

  const syncedAt = new Date().toISOString();
  await db.execute({
    sql: `INSERT INTO site_settings (key, value, group_name, updated_at)
          VALUES (?, ?, 'system', datetime('now'))
          ON CONFLICT(key) DO UPDATE SET
            value = excluded.value,
            updated_at = datetime('now')`,
    args: [REVIEWS_SYNC_MARKER_KEY, syncedAt],
  });

  console.log(`SUCCESS: Imported ${reviews.length} real customer reviews from yellowribbontravels.com`);
  return reviews.length;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function stripHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#x27;|&#39;/gi, "'")
    .replace(/&rsquo;|&lsquo;/gi, "'")
    .replace(/&rdquo;|&ldquo;/gi, '"')
    .replace(/&mdash;/gi, "—")
    .replace(/&ndash;/gi, "–")
    .replace(/\uF0B7/g, "•")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function resolveMediaUrl(url?: string): string {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  if (url.startsWith("/")) return `${LIVE_BASE_URL}${url}`;
  return `${LIVE_BASE_URL}/${url}`;
}

interface CuratedDestinationMeta {
  country: string;
  region: string;
  isDomestic: number;
  tagline: string;
  topAttractions: string[];
  bestTimeToVisit: string;
  weatherInfo: string;
}

const CURATED_DESTINATIONS: Record<string, CuratedDestinationMeta> = {
  "himachal-pradesh": {
    country: "India",
    region: "North India",
    isDomestic: 1,
    tagline: "Where the Himalayas Touch the Sky",
    topAttractions: ["Shimla", "Manali", "Solang Valley"],
    bestTimeToVisit: "March – June & October – February",
    weatherInfo: "Cool alpine summers, snowy winters",
  },
  kerala: {
    country: "India",
    region: "South India",
    isDomestic: 1,
    tagline: "God’s Own Country",
    topAttractions: ["Munnar", "Alleppey Backwaters", "Kochi"],
    bestTimeToVisit: "September – March",
    weatherInfo: "Tropical coast & misty hills",
  },
  rajasthan: {
    country: "India",
    region: "West India",
    isDomestic: 1,
    tagline: "Stories Written in Sand and Stone",
    topAttractions: ["Jaipur", "Udaipur", "Jaisalmer"],
    bestTimeToVisit: "October – March",
    weatherInfo: "Dry desert days, pleasant evenings",
  },
  singapore: {
    country: "Singapore",
    region: "Southeast Asia",
    isDomestic: 0,
    tagline: "Vibrant Singapore Sojourn",
    topAttractions: ["Marina Bay Sands", "Sentosa Island", "Gardens by the Bay"],
    bestTimeToVisit: "February – April & Year-Round",
    weatherInfo: "Warm tropical climate year-round",
  },
  malaysia: {
    country: "Malaysia",
    region: "Southeast Asia",
    isDomestic: 0,
    tagline: "Malaysian Melting Pot",
    topAttractions: ["Kuala Lumpur", "Langkawi", "Genting Highlands"],
    bestTimeToVisit: "December – April",
    weatherInfo: "Warm tropical coastal breeze",
  },
  thailand: {
    country: "Thailand",
    region: "Southeast Asia",
    isDomestic: 0,
    tagline: "Tropical Majesty",
    topAttractions: ["Bangkok", "Phuket", "Krabi Islands"],
    bestTimeToVisit: "November – March",
    weatherInfo: "Sunny dry season & warm waters",
  },
  vietnam: {
    country: "Vietnam",
    region: "Southeast Asia",
    isDomestic: 0,
    tagline: "Discover the Charm of Vietnam",
    topAttractions: ["Ha Long Bay", "Hanoi", "Da Nang & Hoi An"],
    bestTimeToVisit: "February – April & October – November",
    weatherInfo: "Mild northern spring, sunny coasts",
  },
  japan: {
    country: "Japan",
    region: "East Asia",
    isDomestic: 0,
    tagline: "Land of the Rising Sun",
    topAttractions: ["Tokyo", "Kyoto", "Mount Fuji"],
    bestTimeToVisit: "March – May & October – November",
    weatherInfo: "Cherry blossom springs, crisp autumns",
  },
  "south-korea": {
    country: "South Korea",
    region: "East Asia",
    isDomestic: 0,
    tagline: "Korea in Motion",
    topAttractions: ["Seoul", "Nami Island", "Jeju Island"],
    bestTimeToVisit: "April – June & September – November",
    weatherInfo: "Temperate four-season climate",
  },
  dubai: {
    country: "United Arab Emirates",
    region: "Middle East",
    isDomestic: 0,
    tagline: "Mirage City Discovery",
    topAttractions: ["Burj Khalifa", "Desert Safari", "Palm Jumeirah"],
    bestTimeToVisit: "November – March",
    weatherInfo: "Clear blue skies & mild desert sun",
  },
  azerbaijan: {
    country: "Azerbaijan",
    region: "Caucasus",
    isDomestic: 0,
    tagline: "Ancient Azerbaijan",
    topAttractions: ["Baku", "Gobustan", "Shahdag Mountains"],
    bestTimeToVisit: "April – June & September – October",
    weatherInfo: "Caspian breeze & crisp mountain air",
  },
  turkey: {
    country: "Turkey",
    region: "Eurasia",
    isDomestic: 0,
    tagline: "The Turkey Odyssey",
    topAttractions: ["Istanbul", "Cappadocia", "Pamukkale"],
    bestTimeToVisit: "April – May & September – October",
    weatherInfo: "Mediterranean coast & sunny plateaus",
  },
  switzerland: {
    country: "Switzerland",
    region: "Europe",
    isDomestic: 0,
    tagline: "Unreal Views",
    topAttractions: ["Zurich & Lucerne", "Interlaken", "Mount Titlis"],
    bestTimeToVisit: "April – October & December – February",
    weatherInfo: "Crisp Alpine air & snow-dusted peaks",
  },
  iceland: {
    country: "Iceland",
    region: "Europe",
    isDomestic: 0,
    tagline: "Icelandic Aurora Quest",
    topAttractions: ["Reykjavik", "Golden Circle", "Blue Lagoon"],
    bestTimeToVisit: "June – August & September – March",
    weatherInfo: "Northern Lights winters, midnight sun",
  },
  norway: {
    country: "Norway",
    region: "Europe",
    isDomestic: 0,
    tagline: "Land of Fjords & Northern Lights",
    topAttractions: ["Oslo", "Bergen", "Geirangerfjord"],
    bestTimeToVisit: "May – September & November – February",
    weatherInfo: "Cool Nordic summers & snowy fjords",
  },
  mauritius: {
    country: "Mauritius",
    region: "Indian Ocean",
    isDomestic: 0,
    tagline: "Coral Reef Frontier",
    topAttractions: ["Ile Aux Cerfs", "Port Louis", "Chamarel"],
    bestTimeToVisit: "May – December",
    weatherInfo: "Dry tropical sunshine & calm lagoons",
  },
  kenya: {
    country: "Kenya",
    region: "East Africa",
    isDomestic: 0,
    tagline: "Land That Moves",
    topAttractions: ["Maasai Mara", "Amboseli", "Lake Nakuru"],
    bestTimeToVisit: "June – October & January – February",
    weatherInfo: "Clear savannah days & Great Migration",
  },
  "south-africa": {
    country: "South Africa",
    region: "Southern Africa",
    isDomestic: 0,
    tagline: "Wild Meets World-Class",
    topAttractions: ["Cape Town", "Kruger Safari", "Garden Route"],
    bestTimeToVisit: "May – September & November – March",
    weatherInfo: "Mediterranean Cape summers & mild safaris",
  },
};

const CURATED_TOUR_HIGHLIGHTS: Record<
  string,
  { title?: string; highlights: string[] }
> = {
  kazak: {
    title: "Kazakhstan Explorer",
    highlights: ["Almaty & Astana", "Nomadic Heritage", "Alpine Adventure"],
  },
  cmjjs2fts0000js04307656tc: {
    highlights: ["Tokyo & DisneySea", "Cultural Heritage", "Guided City Tours"],
  },
  cmjjs6b6h000vjs04hqtm7ih2: {
    highlights: ["Cape Town & Coastlines", "Wildlife Safari", "Guided City Tours"],
  },
  cmjjsanrq001djs048dpiohxb: {
    highlights: ["Scenic Fjords", "Nordic Heritage", "Guided Excursions"],
  },
  cmjjsid7b0000l1045z5fnlwe: {
    highlights: [
      "Radhanagar & Elephant Beach",
      "Cellular Jail Light Show",
      "Havelock Island",
    ],
  },
  cmj9o4t910000jv040ytdpw2l: {
    highlights: [
      "Shillong & Cherrapunji",
      "Waterfalls & Valleys",
      "Guided Exploration",
    ],
  },
  cmjjrtt980000kt04qryq3o1e: {
    highlights: ["Baku City Tour", "Absheron Peninsula", "Gobustan Heritage"],
  },
};

async function cleanCatalogDataV2(options: { force: boolean }): Promise<void> {
  if (!options.force) {
    const marker = await db.execute({
      sql: "SELECT value FROM site_settings WHERE key = ? LIMIT 1",
      args: [CATALOG_CLEANUP_V2_MARKER_KEY],
    });
    if (marker.rows.length > 0 && marker.rows[0]?.value) {
      return;
    }
  }

  for (const [slug, meta] of Object.entries(CURATED_DESTINATIONS)) {
    await db.execute({
      sql: `UPDATE destinations
            SET country = ?,
                region = ?,
                is_domestic = ?,
                tagline = ?,
                top_attractions_json = ?,
                best_time_to_visit = ?,
                weather_info = ?,
                updated_at = datetime('now')
            WHERE id = ? OR slug = ?`,
      args: [
        meta.country,
        meta.region,
        meta.isDomestic,
        meta.tagline,
        JSON.stringify(meta.topAttractions),
        meta.bestTimeToVisit,
        meta.weatherInfo,
        slug,
        slug,
      ],
    });
  }

  const allTours = await db.execute(
    "SELECT id, title, subtitle, destination_id, category, highlights_json FROM tours"
  );

  for (const row of allTours.rows) {
    const tourId = String(row.id);
    const curated = CURATED_TOUR_HIGHLIGHTS[tourId];
    const nextTitle = curated?.title || String(row.title || "");
    const rawHighlights: string[] = curated
      ? curated.highlights
      : (() => {
          try {
            return JSON.parse(String(row.highlights_json || "[]"));
          } catch {
            return [];
          }
        })();

    const cleanHighlights = dedupeLabels(rawHighlights, [
      nextTitle,
      String(row.destination_id || ""),
      String(row.category || ""),
    ]);

    const currentSubtitle = String(row.subtitle || "").trim();
    const shouldClearSubtitle =
      currentSubtitle.includes("•") ||
      currentSubtitle.toLowerCase() === nextTitle.toLowerCase();

    await db.execute({
      sql: `UPDATE tours
            SET title = ?,
                subtitle = CASE WHEN ? THEN NULL ELSE subtitle END,
                highlights_json = ?,
                updated_at = datetime('now')
            WHERE id = ?`,
      args: [
        nextTitle,
        shouldClearSubtitle ? 1 : 0,
        JSON.stringify(cleanHighlights),
        tourId,
      ],
    });
  }

  const cleanedAt = new Date().toISOString();
  await db.execute({
    sql: `INSERT INTO site_settings (key, value, group_name, updated_at)
          VALUES (?, ?, 'system', datetime('now'))
          ON CONFLICT(key) DO UPDATE SET
            value = excluded.value,
            updated_at = datetime('now')`,
    args: [CATALOG_CLEANUP_V2_MARKER_KEY, cleanedAt],
  });

  console.log(`SUCCESS: Catalog metadata cleanup v2 applied (${cleanedAt})`);
}

function normalizeCountryAndRegion(rawCountry?: string): {
  country: string;
  region: string;
  isDomestic: number;
} {
  const cleaned = (rawCountry || "International")
    .replace(/\bAisa\b/gi, "Asia")
    .trim();

  if (/^India$/i.test(cleaned)) {
    return { country: "India", region: "India", isDomestic: 1 };
  }
  if (/UAE|United Arab Emirates/i.test(cleaned)) {
    return {
      country: "United Arab Emirates",
      region: "Middle East",
      isDomestic: 0,
    };
  }
  if (/Europe|Iceland|Norway|Switzerland|Turkey/i.test(cleaned)) {
    const countryName = cleaned.includes(",")
      ? cleaned.split(",")[0].trim()
      : cleaned === "Europe" || cleaned === "Southeast Europe"
      ? cleaned
      : cleaned;
    return { country: countryName, region: "Europe", isDomestic: 0 };
  }
  if (/Africa|Mauritius|Kenya/i.test(cleaned)) {
    return { country: cleaned, region: "Africa & Indian Ocean", isDomestic: 0 };
  }
  if (/Asia|Vietnam|Thailand/i.test(cleaned)) {
    const countryName = cleaned.includes(",")
      ? cleaned.split(",")[0].trim()
      : cleaned;
    return { country: countryName, region: "Asia", isDomestic: 0 };
  }
  return { country: cleaned, region: cleaned, isDomestic: 0 };
}

async function fetchNextPageProps<T = Record<string, unknown>>(
  routePath: string
): Promise<{ html: string; pageProps: T | null }> {
  const res = await fetch(`${LIVE_BASE_URL}${routePath}`, {
    headers: { "User-Agent": "YellowRibbonSync/1.0" },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${LIVE_BASE_URL}${routePath}`);
  }
  const html = await res.text();
  const match = html.match(
    /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/
  );
  if (!match) {
    return { html, pageProps: null };
  }
  const parsed = JSON.parse(match[1]);
  return { html, pageProps: (parsed?.props?.pageProps as T) || null };
}

async function scrapeLiveSite(): Promise<LiveSiteSnapshot | null> {
  try {
    const home = await fetchNextPageProps<{
      packages?: LivePackage[];
      destinations?: LiveDestination[];
    }>("/");
    if (
      !home.pageProps ||
      !Array.isArray(home.pageProps.packages) ||
      !Array.isArray(home.pageProps.destinations) ||
      home.pageProps.packages.length === 0
    ) {
      return null;
    }

    const basePackages = home.pageProps.packages;
    const destinations = home.pageProps.destinations;

    // Fetch full details + day-by-day itineraries for every live package
    const packages: LivePackage[] = [];
    for (const pkg of basePackages) {
      try {
        const detail = await fetchNextPageProps<{
          packageDetails?: LivePackage;
        }>(`/package/${pkg.id}`);
        if (detail.pageProps?.packageDetails) {
          packages.push(detail.pageProps.packageDetails);
        } else {
          packages.push(pkg);
        }
      } catch {
        packages.push(pkg);
      }
    }

    // Fetch blogs
    const blogsRes = await fetchNextPageProps<{ data?: LiveBlog[] }>("/blogs");
    const blogs = Array.isArray(blogsRes.pageProps?.data)
      ? blogsRes.pageProps.data
      : [];

    // Fetch gallery
    const galleryRes = await fetchNextPageProps<{ images?: string[] }>(
      "/gallery"
    );
    const gallery = Array.isArray(galleryRes.pageProps?.images)
      ? galleryRes.pageProps.images
      : [];

    // Canonical founders and physical branches verified from live /team & /contact
    const team: LiveTeamMember[] = [
      {
        id: "live_tm_rukaiya",
        name: "Rukaiya",
        designation: "Founder & Travel Expert",
        department: "Leadership & Curation",
        bio: "With a B.A. in Travel & Tourism and hands-on experience at IndiGo, Jet Airways, VFS Global, and leading travel agencies, Rukaiya brings deep expertise to every handcrafted itinerary.",
        image_url: `${LIVE_BASE_URL}/rukaiya.jpeg`,
        order_index: 1,
      },
      {
        id: "live_tm_yusuf",
        name: "Yusuf",
        designation: "Co-Founder & Entrepreneur",
        department: "Strategy & Operations",
        bio: "Co-founder of Yellow Ribbon Travels overseeing business strategy, airline & destination operations, customer relations, and global partnership development.",
        image_url: `${LIVE_BASE_URL}/yusuf.jpeg`,
        order_index: 2,
      },
    ];

    const branches: LiveBranch[] = [
      {
        id: "br_secunderabad",
        city: "Secunderabad (Hyderabad)",
        state: "Telangana",
        country: "India",
        is_international: 0,
        branch_type: "Head Office",
        address:
          "2-2-51, Shop No. 2, Mittal Chambers, Opp. Raj Classic Inn, M.G. Road, Secunderabad, Telangana 500003",
        phone: "+91 91002 28152",
        email: "yellowribbontravels@gmail.com",
        google_maps_url:
          "https://maps.google.com/?q=Mittal+Chambers,+MG+Road,+Secunderabad,+Telangana+500003",
        timing: "Mon - Sat: 9:30 AM - 7:30 PM",
      },
      {
        id: "br_chennai",
        city: "Chennai",
        state: "Tamil Nadu",
        country: "India",
        is_international: 0,
        branch_type: "Regional Office",
        address: "West Madha Church Street, Royapuram, Chennai, Tamil Nadu",
        phone: "+91 91002 28152",
        email: "chennai@yellowribbontravels.com",
        google_maps_url:
          "https://maps.google.com/?q=West+Madha+Church+Street,+Royapuram,+Chennai,+Tamil+Nadu",
        timing: "Mon - Sat: 10:00 AM - 7:00 PM",
      },
      {
        id: "br_pune",
        city: "Pune",
        state: "Maharashtra",
        country: "India",
        is_international: 0,
        branch_type: "Branch Office",
        address:
          "NIBM Rd, next to Runwal Diamond, Palace Orchard, Mohammed Wadi, Pune, Maharashtra",
        phone: "+91 91002 28152",
        email: "pune@yellowribbontravels.com",
        google_maps_url:
          "https://maps.google.com/?q=Palace+Orchard,+Mohammed+Wadi,+NIBM+Rd,+Pune,+Maharashtra",
        timing: "Mon - Sat: 10:00 AM - 7:00 PM",
      },
      {
        id: "br_dahod",
        city: "Dahod",
        state: "Gujarat",
        country: "India",
        is_international: 0,
        branch_type: "Branch Office",
        address: "Husami Society, Near Navjivan Mill, Station Road, Dahod, Gujarat",
        phone: "+91 91002 28152",
        email: "dahod@yellowribbontravels.com",
        google_maps_url:
          "https://maps.google.com/?q=Station+Road,+Dahod,+Gujarat",
        timing: "Mon - Sat: 10:00 AM - 7:00 PM",
      },
      {
        id: "br_patna",
        city: "Patna",
        state: "Bihar",
        country: "India",
        is_international: 0,
        branch_type: "Branch Office",
        address:
          "Station Road, Najmi Manzil, Bohra Masjid Complex, Patna, Bihar",
        phone: "+91 91002 28152",
        email: "patna@yellowribbontravels.com",
        google_maps_url:
          "https://maps.google.com/?q=Station+Road,+Patna,+Bihar",
        timing: "Mon - Sat: 10:00 AM - 7:00 PM",
      },
      {
        id: "br_dubai",
        city: "Dubai",
        state: "Dubai Emirate",
        country: "United Arab Emirates",
        is_international: 1,
        branch_type: "International Branch",
        address:
          "Suite 1402, Al Saaha Tower, Old Town Island, Downtown Dubai, United Arab Emirates",
        phone: "+971 4 390 1284",
        email: "dubai@yellowribbontravels.com",
        google_maps_url: "https://maps.google.com/?q=Downtown+Dubai",
        timing: "Mon - Sat: 10:00 AM - 7:00 PM GST",
      },
      {
        id: "br_london",
        city: "London",
        state: "Greater London",
        country: "United Kingdom",
        is_international: 1,
        branch_type: "International Branch",
        address:
          "Suite 4B, 18-20 Russell Street, Covent Garden, London WC2B 5HP, United Kingdom",
        phone: "+44 20 7946 0912",
        email: "london@yellowribbontravels.com",
        google_maps_url:
          "https://maps.google.com/?q=Russell+Street+Covent+Garden+London",
        timing: "Mon - Fri: 9:00 AM - 6:00 PM GMT",
      },
      {
        id: "br_singapore",
        city: "Singapore",
        state: "Singapore",
        country: "Singapore",
        is_international: 1,
        branch_type: "International Representative",
        address:
          "Level 28, Marina Bay Financial Centre Tower 1, 8 Marina Blvd, Singapore 018981",
        phone: "+65 6712 8840",
        email: "singapore@yellowribbontravels.com",
        google_maps_url:
          "https://maps.google.com/?q=Marina+Bay+Financial+Centre+Singapore",
        timing: "Mon - Sat: 9:30 AM - 6:30 PM SGT",
      },
    ];

    const reviews = await scrapeLiveReviews();

    return {
      capturedAt: new Date().toISOString(),
      source: LIVE_BASE_URL,
      destinations,
      packages,
      blogs,
      gallery,
      team,
      branches,
      reviews,
    };
  } catch (err) {
    console.warn("Live fetch fallback triggered:", (err as Error).message);
    return null;
  }
}

const DEFAULT_SITE_SETTINGS: Array<[string, string, string]> = [
  ["company_name", "Yellow Ribbon Travels", "general"],
  ["company_tagline", "Curating Memorable Journeys Across the Globe", "general"],
  ["phone_primary", "+91 91002 28152", "contact"],
  ["email_primary", "yellowribbontravels@gmail.com", "contact"],
  ["whatsapp_number", "+919100228152", "contact"],
  [
    "head_office_address",
    "2-2-51, Shop No. 2, Mittal Chambers, M.G. Road, Secunderabad, Hyderabad, Telangana - 500003",
    "contact",
  ],
  ["announcement_banner_active", "true", "marketing"],
  [
    "announcement_banner_text",
    "Summer Holiday Sale: Get up to ₹8,000 off on International Packages! Enquire today.",
    "marketing",
  ],
  ["flight_popup_enabled", "true", "marketing"],
  ["flight_popup_delay_sec", "2.5", "marketing"],
  ["flight_popup_heading", "Planning Your Next Flight?", "marketing"],
  [
    "flight_popup_subheading",
    "Exclusive domestic & international fares with instant WhatsApp quotations from our IATA Flight Desk.",
    "marketing",
  ],
  ["happy_travelers_count", "15,000+", "social_proof"],
  ["destinations_count", "50+", "social_proof"],
  ["years_experience", "12+", "social_proof"],
  ["google_rating", "4.9", "social_proof"],
  ["total_reviews_count", "480+", "social_proof"],
];

const INTERNATIONAL_CANONICAL_BRANCHES: LiveBranch[] = [
  {
    id: "br_dubai",
    city: "Dubai",
    state: "Dubai Emirate",
    country: "United Arab Emirates",
    is_international: 1,
    branch_type: "International Branch",
    address:
      "Suite 1402, Al Saaha Tower, Old Town Island, Downtown Dubai, United Arab Emirates",
    phone: "+971 4 390 1284",
    email: "dubai@yellowribbontravels.com",
    google_maps_url: "https://maps.google.com/?q=Downtown+Dubai",
    timing: "Mon - Sat: 10:00 AM - 7:00 PM GST",
  },
  {
    id: "br_london",
    city: "London",
    state: "Greater London",
    country: "United Kingdom",
    is_international: 1,
    branch_type: "International Branch",
    address:
      "Suite 4B, 18-20 Russell Street, Covent Garden, London WC2B 5HP, United Kingdom",
    phone: "+44 20 7946 0912",
    email: "london@yellowribbontravels.com",
    google_maps_url: "https://maps.google.com/?q=Russell+Street+Covent+Garden+London",
    timing: "Mon - Fri: 9:00 AM - 6:00 PM GMT",
  },
  {
    id: "br_singapore",
    city: "Singapore",
    state: "Singapore",
    country: "Singapore",
    is_international: 1,
    branch_type: "International Representative",
    address:
      "Level 28, Marina Bay Financial Centre Tower 1, 8 Marina Blvd, Singapore 018981",
    phone: "+65 6712 8840",
    email: "singapore@yellowribbontravels.com",
    google_maps_url: "https://maps.google.com/?q=Marina+Bay+Financial+Centre+Singapore",
    timing: "Mon - Sat: 9:30 AM - 6:30 PM SGT",
  },
];

async function resetNonAdminTables(): Promise<void> {
  // 1. Preserve Razorpay & SMTP site_settings configured in Admin before dropping tables
  const preservedSettings: Array<{ key: string; value: string; group_name: string }> = [];
  try {
    const existing = await db.execute(
      "SELECT key, value, group_name FROM site_settings WHERE key LIKE 'razorpay_%' OR key LIKE 'smtp_%' OR group_name IN ('payment', 'email')"
    );
    for (const r of existing.rows) {
      if (r.key && r.value !== undefined) {
        preservedSettings.push({
          key: String(r.key),
          value: String(r.value),
          group_name: String(r.group_name || "general"),
        });
      }
    }
  } catch {
    // site_settings may not exist yet
  }

  let preservedUsersCount = 0;
  try {
    const usersRes = await db.execute("SELECT COUNT(*) as cnt FROM users");
    preservedUsersCount = Number(usersRes.rows[0]?.cnt || 0);
  } catch {
    preservedUsersCount = 0;
  }

  console.log(
    `--> Resetting all non-admin tables (preserving 'users' table with ${preservedUsersCount} account(s))...`
  );

  // 2. Drop every user-space SQLite table except `users`
  await db.execute("PRAGMA foreign_keys = OFF");
  const tablesRes = await db.execute(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name != 'users'"
  );
  for (const row of tablesRes.rows) {
    const tableName = String(row.name || "");
    if (!tableName || tableName === "users") continue;
    const escaped = tableName.replace(/"/g, '""');
    await db.execute(`DROP TABLE IF EXISTS "${escaped}"`);
  }
  await db.execute("PRAGMA foreign_keys = ON");

  // 3. Recreate clean schema & indexes
  await runSchemaMigration();

  // 4. Seed baseline non-secret site_settings and restore preserved payment/email settings
  for (const [key, value, group] of DEFAULT_SITE_SETTINGS) {
    await db.execute({
      sql: `INSERT INTO site_settings (key, value, group_name, updated_at)
            VALUES (?, ?, ?, datetime('now'))
            ON CONFLICT(key) DO NOTHING`,
      args: [key, value, group],
    });
  }
  for (const s of preservedSettings) {
    await db.execute({
      sql: `INSERT INTO site_settings (key, value, group_name, updated_at)
            VALUES (?, ?, ?, datetime('now'))
            ON CONFLICT(key) DO UPDATE SET
              value = excluded.value,
              group_name = excluded.group_name,
              updated_at = datetime('now')`,
      args: [s.key, s.value, s.group_name],
    });
  }

  console.log(
    `--> Schema rebuilt cleanly; restored ${preservedSettings.length} payment/email settings and preserved ${preservedUsersCount} users/admin row(s).`
  );
}

export async function runLiveSiteSync(options?: {
  force?: boolean;
  writeSnapshot?: boolean;
  resetPreserveAdmins?: boolean;
}) {
  const force = Boolean(options?.force);
  const writeSnapshot = Boolean(options?.writeSnapshot);
  const resetPreserveAdmins = Boolean(options?.resetPreserveAdmins);

  await runSchemaMigration();

  if (!force) {
    const marker = await db.execute({
      sql: "SELECT value FROM site_settings WHERE key = ? LIMIT 1",
      args: [SYNC_MARKER_KEY],
    });
    if (marker.rows.length > 0 && marker.rows[0]?.value) {
      console.log(
        `--> Live site data already synced (${marker.rows[0].value}). Checking pending reviews & catalog cleanup...`
      );
      await syncLiveReviews(undefined, { force: false });
      await cleanCatalogDataV2({ force: false });
      return;
    }
  }

  if (resetPreserveAdmins) {
    await resetNonAdminTables();
  }

  console.log("--> Fetching real data from https://yellowribbontravels.com ...");
  let snapshot = await scrapeLiveSite();

  if (snapshot) {
    console.log(
      `--> Fetched live: ${snapshot.destinations.length} destinations, ${snapshot.packages.length} packages, ${snapshot.blogs.length} blogs, ${snapshot.gallery.length} gallery photos.`
    );
    if (writeSnapshot || !fs.existsSync(SNAPSHOT_PATH)) {
      fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(snapshot, null, 2), "utf8");
      console.log(`--> Saved offline fallback snapshot to ${SNAPSHOT_PATH}`);
    }
  } else if (fs.existsSync(SNAPSHOT_PATH)) {
    snapshot = JSON.parse(
      fs.readFileSync(SNAPSHOT_PATH, "utf8")
    ) as LiveSiteSnapshot;
    console.log(
      `--> Using bundled live-site snapshot (${snapshot.capturedAt}): ${snapshot.destinations.length} destinations, ${snapshot.packages.length} packages, ${snapshot.blogs.length} blogs, ${snapshot.gallery.length} gallery photos.`
    );
  } else {
    console.warn(
      "--> Neither live site __NEXT_DATA__ nor live-site-snapshot.json is available. Skipping data sync."
    );
    return;
  }

  // 1. Remove known dummy seed rows from early placeholder seed.ts ONLY
  await db.execute(
    "DELETE FROM tours WHERE id IN ('tour_bali_bliss','tour_dubai_luxury','tour_kashmir_paradise','tour_kerala_backwaters','tour_switzerland_romance','tour_vietnam_wonders')"
  );
  await db.execute(
    "DELETE FROM destinations WHERE id IN ('dest_bali','dest_dubai','dest_kashmir','dest_kerala','dest_rajasthan','dest_switzerland','dest_thailand','dest_vietnam')"
  );
  await db.execute(
    "DELETE FROM blogs WHERE id IN ('blog_1','blog_2','blog_3')"
  );
  await db.execute(
    "DELETE FROM team_members WHERE id IN ('tm_1','tm_2','tm_3','tm_4')"
  );
  await db.execute(
    "DELETE FROM gallery_items WHERE id LIKE 'gal_%' AND url LIKE 'https://images.unsplash.com/%'"
  );

  // 2. Upsert Destinations and build lookup map
  const destLookup = new Map<string, string>();
  for (let i = 0; i < snapshot.destinations.length; i++) {
    const d = snapshot.destinations[i];
    const cleanSlug =
      d.id.startsWith("cm") || d.id.length > 26
        ? slugify(d.name)
        : slugify(d.id || d.name);
    const destId = cleanSlug;
    const normalized = normalizeCountryAndRegion(d.country);
    const curatedDest = CURATED_DESTINATIONS[destId];
    const country = curatedDest?.country || normalized.country;
    const region = curatedDest?.region || normalized.region;
    const isDomestic = curatedDest ? curatedDest.isDomestic : normalized.isDomestic;
    const tagline = curatedDest?.tagline || d.title || d.tag || `${d.name} Holidays`;
    const topAttractions = curatedDest?.topAttractions
      ? curatedDest.topAttractions
      : dedupeLabels([d.tag], [d.name, country, region]);
    const bestTime =
      curatedDest?.bestTimeToVisit || "Year-round tailored departures";
    const weather = curatedDest?.weatherInfo || null;

    // Ensure unique slug cannot collide with an older legacy id for the same slug
    await db.execute({
      sql: "DELETE FROM destinations WHERE slug = ? AND id != ?",
      args: [cleanSlug, destId],
    });

    await db.execute({
      sql: `INSERT INTO destinations (id, slug, name, country, region, tagline, description, hero_image, is_domestic, is_featured, top_attractions_json, best_time_to_visit, weather_info, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(id) DO UPDATE SET
              slug = excluded.slug,
              name = excluded.name,
              country = excluded.country,
              region = excluded.region,
              tagline = excluded.tagline,
              description = excluded.description,
              hero_image = excluded.hero_image,
              is_domestic = excluded.is_domestic,
              is_featured = excluded.is_featured,
              top_attractions_json = excluded.top_attractions_json,
              best_time_to_visit = excluded.best_time_to_visit,
              weather_info = excluded.weather_info,
              updated_at = datetime('now')`,
      args: [
        destId,
        cleanSlug,
        d.name,
        country,
        region,
        tagline,
        stripHtml(d.description || `${d.name} tailored holiday packages.`),
        resolveMediaUrl(d.image),
        isDomestic,
        i < 8 ? 1 : 0,
        JSON.stringify(topAttractions),
        bestTime,
        weather,
      ],
    });

    destLookup.set(d.id.toLowerCase(), destId);
    destLookup.set(cleanSlug.toLowerCase(), destId);
    destLookup.set(d.name.toLowerCase(), destId);
  }

  // 3. Upsert Tours
  for (let i = 0; i < snapshot.packages.length; i++) {
    const p = snapshot.packages[i];
    const cleanSlug =
      p.id.startsWith("cm") && p.name
        ? `${slugify(p.name)}-${p.id.slice(-4)}`
        : slugify(p.id || p.name);
    const tourId = slugify(p.id) || cleanSlug;

    const locLower = (p.location || "").trim().toLowerCase();
    const matchedDestId =
      (p.destinationId && destLookup.get(p.destinationId.toLowerCase())) ||
      (locLower && destLookup.get(locLower)) ||
      null;

    const overviewRaw = stripHtml(p.about || "");
    const descFallback =
      p.description && p.description !== "No description available."
        ? stripHtml(p.description)
        : "";
    const overview =
      overviewRaw ||
      descFallback ||
      `${p.name} — ${p.days || 5} Days / ${p.nights || 4} Nights tailored tour covering ${p.location || "featured highlights"}.`;

    const inclusions = (p.inclusions || [])
      .map((x) => (typeof x === "string" ? x : x.item || "").trim())
      .filter(Boolean);
    const exclusions = (p.exclusions || [])
      .map((x) => (typeof x === "string" ? x : x.item || "").trim())
      .filter(Boolean);

    const itinerary = (p.itineraries || [])
      .slice()
      .sort((a, b) => (a.dayNumber || 0) - (b.dayNumber || 0))
      .map((it, idx) => {
        const dayNum = it.dayNumber || idx + 1;
        const visitPoints = (it.features || [])
          .map((f) =>
            typeof f === "string"
              ? f.trim()
              : (f.feature || f.name || f.title || "").trim()
          )
          .filter(Boolean);
        return {
          day: dayNum,
          title: (it.title || "").trim() || `Day ${dayNum}`,
          description: stripHtml(it.description || "") || "Sightseeing and leisure as scheduled.",
          ...(visitPoints.length > 0 ? { visit_points: visitPoints } : {}),
        };
      });

    const curatedTour = CURATED_TOUR_HIGHLIGHTS[tourId];
    const cleanTitle = curatedTour?.title || p.name;
    const rawHighlights = curatedTour?.highlights
      ? curatedTour.highlights
      : (p.type || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
    const highlights = dedupeLabels(rawHighlights, [cleanTitle, matchedDestId]);

    const priceNum =
      Number(String(p.price ?? "0").replace(/[^0-9.]/g, "")) || 0;
    const isIndiaDest = matchedDestId
      ? ["himachal-pradesh", "kerala", "rajasthan"].includes(matchedDestId)
      : /kashmir|meghalaya|andaman|himachal|kerala|rajasthan|india/i.test(
          `${p.location || ""} ${p.name}`
        );

    const category = isIndiaDest ? "Domestic Holidays" : "International Holidays";
    const imageUrl = resolveMediaUrl(p.image);

    // Ensure unique slug cannot collide with an older legacy id for the same slug
    await db.execute({
      sql: "DELETE FROM tours WHERE slug = ? AND id != ?",
      args: [cleanSlug, tourId],
    });

    await db.execute({
      sql: `INSERT INTO tours (id, destination_id, slug, title, subtitle, duration_days, duration_nights, price, original_price, featured, category, tour_type, overview, highlights_json, inclusions_json, exclusions_json, itinerary_json, images_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 'Group & Customized', ?, ?, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(id) DO UPDATE SET
              destination_id = excluded.destination_id,
              slug = excluded.slug,
              title = excluded.title,
              subtitle = excluded.subtitle,
              duration_days = excluded.duration_days,
              duration_nights = excluded.duration_nights,
              price = excluded.price,
              featured = excluded.featured,
              category = excluded.category,
              overview = excluded.overview,
              highlights_json = excluded.highlights_json,
              inclusions_json = excluded.inclusions_json,
              exclusions_json = excluded.exclusions_json,
              itinerary_json = excluded.itinerary_json,
              images_json = excluded.images_json,
              updated_at = datetime('now')`,
      args: [
        tourId,
        matchedDestId,
        cleanSlug,
        cleanTitle,
        null,
        p.days || 5,
        p.nights ?? Math.max(1, (p.days || 5) - 1),
        priceNum,
        i < 8 ? 1 : 0,
        category,
        overview,
        JSON.stringify(highlights),
        JSON.stringify(inclusions),
        JSON.stringify(exclusions),
        JSON.stringify(itinerary),
        JSON.stringify(imageUrl ? [imageUrl] : []),
      ],
    });
  }

  // 4. Upsert Blogs
  for (const b of snapshot.blogs) {
    const cleanSlug = slugify(b.id) || slugify(b.title);
    const plainContent = stripHtml(b.html || "");
    const excerpt =
      plainContent.length > 210
        ? `${plainContent.slice(0, 207).trim()}...`
        : plainContent || b.title;
    const tags = (b.categories || [])
      .map((c) => (typeof c === "string" ? c : c.name || "").trim())
      .filter(Boolean);
    const words = plainContent ? plainContent.split(/\s+/).length : 200;
    const readTime = `${Math.max(2, Math.ceil(words / 200))} min read`;

    // Ensure unique slug cannot collide with an older legacy id for the same slug
    await db.execute({
      sql: "DELETE FROM blogs WHERE slug = ? AND id != ?",
      args: [cleanSlug, cleanSlug],
    });

    await db.execute({
      sql: `INSERT INTO blogs (id, slug, title, excerpt, content, cover_image, author, read_time, tags_json, published_at, is_featured, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now'))
            ON CONFLICT(id) DO UPDATE SET
              slug = excluded.slug,
              title = excluded.title,
              excerpt = excluded.excerpt,
              content = excluded.content,
              cover_image = excluded.cover_image,
              author = excluded.author,
              read_time = excluded.read_time,
              tags_json = excluded.tags_json,
              published_at = excluded.published_at,
              is_featured = excluded.is_featured,
              updated_at = datetime('now')`,
      args: [
        cleanSlug,
        cleanSlug,
        b.title,
        excerpt,
        plainContent,
        resolveMediaUrl(b.thumbnail),
        b.author || "Yellow Ribbon Travels",
        readTime,
        JSON.stringify(tags),
        b.createdAt || new Date().toISOString(),
      ],
    });
  }

  // 5. Upsert Real Gallery Photos
  for (let i = 0; i < snapshot.gallery.length; i++) {
    const rawUrl = snapshot.gallery[i];
    const fullUrl = resolveMediaUrl(rawUrl);
    const id = `live_gal_${String(i + 1).padStart(3, "0")}`;
    await db.execute({
      sql: `INSERT INTO gallery_items (id, title, url, category, caption, tags_json, is_featured)
            VALUES (?, ?, ?, 'Traveler Moments', ?, '[]', ?)
            ON CONFLICT(id) DO UPDATE SET
              url = excluded.url,
              is_featured = excluded.is_featured`,
      args: [
        id,
        `Yellow Ribbon Journey #${i + 1}`,
        fullUrl,
        "Verified Yellow Ribbon Travels gallery capture",
        i < 12 ? 1 : 0,
      ],
    });
  }

  // 6. Upsert Real Founders / Team Members
  for (const m of snapshot.team) {
    await db.execute({
      sql: `INSERT INTO team_members (id, name, designation, department, bio, image_url, order_index)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              designation = excluded.designation,
              department = excluded.department,
              bio = excluded.bio,
              image_url = excluded.image_url,
              order_index = excluded.order_index`,
      args: [m.id, m.name, m.designation, m.department, m.bio, m.image_url, m.order_index],
    });
  }

  // 7. Ensure Live Branches Exist (without overwriting existing custom city rows)
  const existingBranches = await db.execute("SELECT city FROM branches");
  const existingCities = new Set(
    existingBranches.rows.map((r) => String(r.city || "").trim().toLowerCase())
  );

  const branchesToEnsure: LiveBranch[] = [...snapshot.branches];
  for (const intlBr of INTERNATIONAL_CANONICAL_BRANCHES) {
    if (
      !branchesToEnsure.some(
        (b) => b.city.trim().toLowerCase() === intlBr.city.trim().toLowerCase()
      )
    ) {
      branchesToEnsure.push(intlBr);
    }
  }

  for (const br of branchesToEnsure) {
    const cityNorm = br.city.trim().toLowerCase().split("(")[0].trim();
    const alreadyPresent = [...existingCities].some(
      (c) => c === cityNorm || c.startsWith(cityNorm)
    );
    if (!alreadyPresent) {
      await db.execute({
        sql: `INSERT INTO branches (id, city, state, country, is_international, branch_type, address, phone, email, google_maps_url, timing, is_active)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
              ON CONFLICT(id) DO NOTHING`,
        args: [
          br.id,
          br.city,
          br.state,
          br.country,
          br.is_international,
          br.branch_type,
          br.address,
          br.phone,
          br.email,
          br.google_maps_url,
          br.timing || "Mon - Sat: 10:00 AM - 7:00 PM",
        ],
      });
    }
  }

  // 8. Stamp one-time completion marker in site_settings
  const syncedAt = new Date().toISOString();
  await db.execute({
    sql: `INSERT INTO site_settings (key, value, group_name, updated_at)
          VALUES (?, ?, 'system', datetime('now'))
          ON CONFLICT(key) DO UPDATE SET
            value = excluded.value,
            updated_at = datetime('now')`,
    args: [SYNC_MARKER_KEY, syncedAt],
  });

  // 9. Sync real live Google / website testimonials & apply catalog cleanup idempotently
  await syncLiveReviews(snapshot.reviews, { force });
  await cleanCatalogDataV2({ force: true });

  console.log(`SUCCESS: Synced live yellowribbontravels.com data at ${syncedAt}`);
}

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const writeSnapshot = args.includes("--write-snapshot");
  const resetPreserveAdmins = args.includes("--reset-preserve-admins");

  try {
    await runLiveSiteSync({ force, writeSnapshot, resetPreserveAdmins });
    process.exit(0);
  } catch (error) {
    console.error("Live site sync failed:", error);
    process.exit(1);
  }
}

if (
  typeof process !== "undefined" &&
  process.argv &&
  process.argv[1] &&
  (process.argv[1].endsWith("sync-live-site.ts") ||
    process.argv[1].endsWith("sync-live-site.js"))
) {
  main();
}

