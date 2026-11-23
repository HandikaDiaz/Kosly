import { ConvexHttpClient } from "convex/browser"
import { api } from "@/convex/_generated/api"

const PUBLIC_SETTINGS_TIMEOUT_MS = 2500

export type PublicAppSettings = {
  pricingEnabled: boolean
}

export async function getPublicSettingsServer(): Promise<PublicAppSettings> {
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL
  if (!convexUrl) {
    return { pricingEnabled: false }
  }

  try {
    const client = new ConvexHttpClient(convexUrl, {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          next: { revalidate: 300 },
        }),
    })

    const settings = await Promise.race([
      client.query(api.appSettings.getPublicSettings, {}),
      new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), PUBLIC_SETTINGS_TIMEOUT_MS)
      ),
    ])

    return {
      pricingEnabled: Boolean(settings?.pricingEnabled),
    }
  } catch (error) {
    console.error("Failed to fetch public settings on server:", error)
    return { pricingEnabled: false }
  }
}
