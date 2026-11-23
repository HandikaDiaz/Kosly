import type { MetadataRoute } from "next"
import { getSiteUrl } from "../lib/siteUrl"

const PRIVATE_DISALLOW_PATHS = [
  "/dashboard",
  "/admin",
  "/api",
  "/login",
  "/onboarding",
  "/ulasan",
  "/penghuni",
  "/rapor",
  "/kos",
  "/*/daftar",
  "/*/bayar",
]

const ALLOWED_AI_CRAWLERS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "Claude-SearchBot",
  "ClaudeBot",
  "PerplexityBot",
  "Google-Extended",
  "Applebot",
  "Applebot-Extended",
]

export default function robots(): MetadataRoute.Robots {
  const production = process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production"
  if (!production) return { rules: { userAgent: "*", disallow: "/" } }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: PRIVATE_DISALLOW_PATHS,
      },
      ...ALLOWED_AI_CRAWLERS.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow: PRIVATE_DISALLOW_PATHS,
      })),
      {
        userAgent: "Bytespider",
        disallow: "/",
      },
    ],
    sitemap: `${getSiteUrl()}/sitemap.xml`,
  }
}
