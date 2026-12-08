import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://yellowribbontravels.com"
  ).replace(/\/+$/, "");

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin/",
          "/api/",
          "/beta/",
          "/account/",
          "/invoice/",
          "/receipt/",
          "/setup/",
          "/itinerary/",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
