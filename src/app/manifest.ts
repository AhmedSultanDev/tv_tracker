import type { MetadataRoute } from "next";

/** Lets phones install the site to the home screen and open it without browser chrome. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ahmed Show Tracker",
    short_name: "Show Tracker",
    description: "Track the shows and movies you watch and always know what's next.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f5f2ec",
    theme_color: "#f5f2ec",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
