import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Money Map",
    short_name: "Money Map",
    description: "Track earning, spending, saving and investing against your goals.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f4f6",
    theme_color: "#15181d",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
