import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Yellow Ribbon Travels",
    short_name: "Yellow Ribbon",
    description:
      "Handcrafted domestic and international tour packages, IATA flight bookings, and neighborhood branch support.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5f0",
    theme_color: "#1b1c20",
    icons: [
      {
        src: "/icon/192",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon/512",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
