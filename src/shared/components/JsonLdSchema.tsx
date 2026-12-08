export default function JsonLdSchema() {
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://yellowribbontravels.com"
  ).replace(/\/+$/, "");

  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": ["TravelAgency", "Organization"],
    "@id": `${baseUrl}/#organization`,
    name: "Yellow Ribbon Travels",
    alternateName: "Yellow Ribbon",
    url: `${baseUrl}/`,
    logo: {
      "@type": "ImageObject",
      url: `${baseUrl}/logo.png`,
      width: 512,
      height: 512,
    },
    image: `${baseUrl}/opengraph-image`,
    description:
      "Accredited Indian travel agency and international tour operator specializing in bespoke domestic and international holiday packages, IATA flight bookings, visa guidance, and neighborhood branch support.",
    telephone: "+91-9100228152",
    email: "yellowribbontravels@gmail.com",
    priceRange: "₹₹₹",
    currenciesAccepted: "INR, USD, EUR, AED, GBP",
    paymentAccepted: "Credit Card, Debit Card, Net Banking, UPI, Razorpay",
    areaServed: [
      { "@type": "Country", name: "India" },
      { "@type": "Country", name: "United Arab Emirates" },
      { "@type": "Country", name: "United Kingdom" },
      { "@type": "Country", name: "Singapore" },
    ],
    knowsAbout: [
      "Domestic Indian Holiday Packages",
      "International Tour Packages",
      "IATA Flight Ticketing",
      "Corporate Travel Management",
      "Tourist Visa Consultation",
    ],
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
        ],
        opens: "09:30",
        closes: "19:30",
      },
    ],
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone: "+91-9100228152",
        contactType: "customer service",
        availableLanguage: ["English", "Hindi", "Telugu", "Tamil", "Gujarati", "Marathi"],
      },
    ],
    address: {
      "@type": "PostalAddress",
      streetAddress:
        "2-2-51, Shop No. 2, Mittal Chambers, Opp. Raj Classic Inn, M.G. Road",
      addressLocality: "Secunderabad",
      addressRegion: "Telangana",
      postalCode: "500003",
      addressCountry: "IN",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 17.4399,
      longitude: 78.4983,
    },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: "4.9",
      reviewCount: "480",
      bestRating: "5",
      worstRating: "1",
    },
    sameAs: [
      "https://www.facebook.com/yellowribbontravels",
      "https://www.instagram.com/yellowribbontravels",
    ],
  };

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${baseUrl}/#website`,
    name: "Yellow Ribbon Travels",
    alternateName: "Yellow Ribbon",
    url: `${baseUrl}/`,
    inLanguage: "en-IN",
    description: "Tailored Holidays, International Tours and Flight Bookings",
    publisher: {
      "@id": `${baseUrl}/#organization`,
    },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${baseUrl}/tours?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
      />
    </>
  );
}
