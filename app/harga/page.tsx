import type { Metadata } from "next"
import { PricingBackLink, PricingPageContent } from "@/components/botkos/pricing-page-content"
import { getPublicSettingsServer } from "@/lib/publicSettings"
import {
  buildBreadcrumbJsonLd,
  buildPublicMetadata,
  buildSoftwareApplicationJsonLd,
  serializeJsonLd,
} from "@/lib/seo"
import "@/app/landing.css"

export const metadata: Metadata = buildPublicMetadata({
  title: "Akses Gratis & Info Paket BotKos",
  description:
    "Gunakan BotKos gratis tanpa batas kamar selama masa uji coba. Kelola kamar kos, pantau jatuh tempo sewa, dan kirim pengingat WhatsApp otomatis.",
  path: "/harga",
})

export default async function PricingPage() {
  const settings = await getPublicSettingsServer()
  const pricingJsonLd = serializeJsonLd([
    buildSoftwareApplicationJsonLd(settings.pricingEnabled),
    buildBreadcrumbJsonLd([
      { name: "Beranda", path: "/" },
      { name: "Harga", path: "/harga" },
    ]),
  ])

  return (
    <main className="lp-root min-h-svh px-5 py-7 sm:px-8 sm:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: pricingJsonLd }}
      />
      <div className="relative mx-auto max-w-7xl">
        <div className="lp-blob lp-blob-gold -top-48 -left-48 h-[32rem] w-[32rem]" />
        <div className="lp-blob lp-blob-warm top-72 -right-32 h-[26rem] w-[26rem]" />
        <PricingBackLink />
        <PricingPageContent initialPricingEnabled={settings.pricingEnabled} />
      </div>
    </main>
  )
}
