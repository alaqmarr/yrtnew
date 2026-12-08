const TYPO_MAP: Record<string, string> = {
  cultrual: "Cultural",
  aisa: "Asia",
};

const JUNK_TAGS = new Set(["regional", "-", "n/a", "none"]);

/**
 * Normalizes a label for case-insensitive comparison.
 */
export function normalizeKey(value?: string | null): string {
  return (value || "").trim().replace(/\s+/g, " ").toLowerCase();
}

function cleanSingleLabel(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (!trimmed) return "";

  const lower = trimmed.toLowerCase();
  if (JUNK_TAGS.has(lower)) return "";
  if (TYPO_MAP[lower]) return TYPO_MAP[lower];

  // Fix known embedded typos while preserving surrounding casing
  let fixed = trimmed
    .replace(/\bCultrual\b/gi, "Cultural")
    .replace(/\bAisa\b/gi, "Asia");

  // Normalize shouting ALL-CAPS tokens (e.g. "TROPICAL" -> "Tropical")
  if (fixed.length > 2 && fixed === fixed.toUpperCase() && /[A-Z]/.test(fixed)) {
    fixed = fixed
      .toLowerCase()
      .replace(/\b[a-z]/g, (c) => c.toUpperCase());
  }

  return fixed;
}

/**
 * Splits comma-separated tokens, fixes known typos/ALL-CAPS, removes junk tags,
 * deduplicates case-insensitively, and excludes any values matching `exclude`.
 */
export function dedupeLabels(
  items: Array<string | null | undefined>,
  exclude: Array<string | null | undefined> = [],
  max?: number
): string[] {
  const excludedKeys = new Set(
    exclude.map((e) => normalizeKey(e)).filter(Boolean)
  );
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of items) {
    if (!item) continue;
    const parts = item.split(",");
    for (const part of parts) {
      const cleaned = cleanSingleLabel(part);
      if (!cleaned) continue;

      const key = normalizeKey(cleaned);
      if (!key || excludedKeys.has(key) || seen.has(key)) continue;

      seen.add(key);
      result.push(cleaned);

      if (typeof max === "number" && result.length >= max) {
        return result;
      }
    }
  }

  return result;
}

/**
 * Formats a concise "Country • Region" subtitle with zero duplicates.
 * Omits country if it repeats `name` while a distinct `region` exists.
 */
export function formatLocationSubtitle(
  country?: string | null,
  region?: string | null,
  name?: string | null
): string {
  const cleanCountry = cleanSingleLabel(country || "");
  const cleanRegion = cleanSingleLabel(region || "");
  const nameKey = normalizeKey(name);
  const countryKey = normalizeKey(cleanCountry);
  const regionKey = normalizeKey(cleanRegion);

  const parts: string[] = [];
  if (cleanCountry && !(countryKey === nameKey && cleanRegion)) {
    parts.push(cleanCountry);
  }
  if (
    cleanRegion &&
    regionKey !== countryKey &&
    regionKey !== nameKey
  ) {
    parts.push(cleanRegion);
  }

  return parts.join(" • ");
}

/**
 * Chooses the best non-redundant description for a tour card.
 * Falls back to `overview` if `subtitle` repeats the title or merely concatenates
 * `destination_name` + `highlights`.
 */
export function getTourCardDescription(tour: {
  title: string;
  subtitle?: string | null;
  overview: string;
  destination_name?: string | null;
  highlights?: string[];
}): string {
  const subtitle = (tour.subtitle || "").trim();
  const overview = (tour.overview || "").trim();

  if (!subtitle) return overview;

  const subKey = normalizeKey(subtitle);
  const titleKey = normalizeKey(tour.title);
  if (subKey === titleKey) return overview;

  if (subtitle.includes("•")) {
    const destKey = normalizeKey(tour.destination_name);
    const hlKeys = (tour.highlights || [])
      .map((h) => normalizeKey(h))
      .filter(Boolean);

    const hasDestPrefix = destKey && subKey.includes(destKey);
    const hasHighlightOverlap = hlKeys.some((h) => subKey.includes(h));

    if ((hasDestPrefix || hasHighlightOverlap) && overview) {
      return overview;
    }
  }

  return subtitle;
}
