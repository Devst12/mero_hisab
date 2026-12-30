import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Hisab — Personal finance in Bikram Sambat",
    short_name: "Hisab",
    description:
      "A private pocket ledger for Nepali rupees, dated in Bikram Sambat. Works offline and syncs between phones with a code, no account needed.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#e9efe8",
    theme_color: "#10241f",
    lang: "en",
    categories: ["finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      {
        name: "Add transaction",
        short_name: "Add",
        description: "Record an expense, income or transfer",
        url: "/?add=1",
        icons: [{ src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Budgets",
        short_name: "Budgets",
        description: "See what is left in this month's budgets",
        url: "/budgets",
        icons: [{ src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Fitness",
        short_name: "Fitness",
        description: "Log workouts and fitness milestones",
        url: "/fitness",
        icons: [{ src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" }],
      },
    ],
  };
}
