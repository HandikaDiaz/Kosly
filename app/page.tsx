import type { Metadata } from "next"
import { LandingPageClient } from "@/components/landing/landing-page-client"
import { getPublicSettingsServer } from "@/lib/publicSettings"
import {
  buildPublicMetadata,
  buildSoftwareApplicationJsonLd,
  serializeJsonLd,
} from "@/lib/seo"

export const metadata: Metadata = buildPublicMetadata({
  title: "BotKos | Aplikasi Manajemen Kamar & Penyewa Kos Indonesia",
  description:
    "Aplikasi manajemen kamar & penyewa kos Indonesia. Pantau status kamar, piutang sewa, dan kirim pengingat tagihan otomatis via WhatsApp & Telegram.",
  path: "/",
  useTitleTemplate: false,
})

export default async function LandingPage() {
  const settings = await getPublicSettingsServer()
  const softwareJsonLd = serializeJsonLd(
    buildSoftwareApplicationJsonLd(settings.pricingEnabled)
  )

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: softwareJsonLd }}
      />
      <LandingPageClient initialPricingEnabled={settings.pricingEnabled} />
    </>
  )
}
