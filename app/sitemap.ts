import type { MetadataRoute } from "next"
import { getSiteUrl } from "../lib/siteUrl"

export const revalidate = 3600 // Cache sitemap at CDN / ISR for 1 hour

// Update these dates whenever core public pages receive substantive content changes.
const SITE_LAST_MODIFIED = new Date("2026-12-18T00:00:00.000Z")
const LEGAL_LAST_MODIFIED = new Date("2026-10-29T00:00:00.000Z")

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getSiteUrl()

  return [
    {
      url: baseUrl,
      lastModified: SITE_LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/faq`,
      lastModified: SITE_LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/harga`,
      lastModified: SITE_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/bantuan`,
      lastModified: SITE_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/kebijakan-privasi`,
      lastModified: LEGAL_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/syarat-ketentuan`,
      lastModified: LEGAL_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ]
}
