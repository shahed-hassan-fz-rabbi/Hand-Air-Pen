import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Likhio Whiteboard",
    short_name: "Likhio",
    description: "A local-first whiteboard for ideas, notes, and lessons.",
    start_url: "/workspace",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#245E68",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
