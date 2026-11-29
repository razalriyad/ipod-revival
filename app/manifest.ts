import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "iPod Revival", short_name: "iPod Revival",
    description: "A tactile music player for the modern web.",
    start_url: "/", scope: "/", display: "standalone", orientation: "any",
    background_color: "#111210", theme_color: "#111210",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" }],
  };
}
