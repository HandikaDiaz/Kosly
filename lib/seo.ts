import type { Metadata } from "next"
import { getSiteUrl } from "@/lib/siteUrl"
import { tierLimits, tierPrices } from "@/convex/lib/subscription_tiers"

export const SITE_NAME = "BotKos"
export const SUPPORT_EMAIL = "support@botkos.online"
export const DEFAULT_OG_IMAGE_PATH = "/og-image.jpg"

export const DEFAULT_OG_IMAGE = {
  url: DEFAULT_OG_IMAGE_PATH,
  width: 1200,
  height: 630,
  alt: "BotKos — Aplikasi Manajemen Kamar & Penyewa Kos via WhatsApp & Telegram",
} as const

type PublicMetadataInput = {
  title: string
  description: string
  path: string
  keywords?: string[]
  robots?: Metadata["robots"]
  useTitleTemplate?: boolean
}

export function buildPublicMetadata({
  title,
  description,
  path,
  keywords,
  robots,
  useTitleTemplate = true,
}: PublicMetadataInput): Metadata {
  const siteUrl = getSiteUrl()
  const normalizedPath = path === "/" ? "/" : path.startsWith("/") ? path : `/${path}`
  const absoluteUrl = normalizedPath === "/" ? siteUrl : `${siteUrl}${normalizedPath}`
  const socialTitle = useTitleTemplate && !title.includes(SITE_NAME) ? `${title} | ${SITE_NAME}` : title

  return {
    title: useTitleTemplate ? title : { absolute: title },
    description,
    ...(keywords ? { keywords } : {}),
    ...(robots ? { robots } : {}),
    alternates: { canonical: normalizedPath },
    openGraph: {
      title: socialTitle,
      description,
      url: absoluteUrl,
      siteName: SITE_NAME,
      locale: "id_ID",
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [DEFAULT_OG_IMAGE_PATH],
    },
  }
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003C")
}

export function buildOrganizationAndWebsiteJsonLd() {
  const siteUrl = getSiteUrl()
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: SITE_NAME,
        alternateName: ["BotKos Indonesia", "Kosly"],
        url: siteUrl,
        description:
          "BotKos adalah platform manajemen kamar dan penyewa kos Indonesia yang memadukan dashboard web real-time dengan pengingat tagihan otomatis via WhatsApp dan Telegram.",
        foundingDate: "2026",
        areaServed: {
          "@type": "Country",
          name: "Indonesia",
        },
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/icon.png`,
          width: 192,
          height: 192,
        },
        image: {
          "@type": "ImageObject",
          url: `${siteUrl}${DEFAULT_OG_IMAGE_PATH}`,
          width: 1200,
          height: 630,
        },
        contactPoint: [
          {
            "@type": "ContactPoint",
            contactType: "customer support",
            email: SUPPORT_EMAIL,
            availableLanguage: ["Indonesian"],
            areaServed: "ID",
          },
        ],
        knowsAbout: [
          "Manajemen kamar kos",
          "Pembukuan kos bulanan",
          "Pengingat tagihan sewa kos otomatis via WhatsApp Cloud API resmi Meta dan Telegram",
          "Asisten AI operasional kos berbahasa Indonesia ramah privasi (UU PDP)",
          "Verifikasi pembayaran penyewa kos dan proteksi anti double-booking",
          "Property management software Indonesia",
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: SITE_NAME,
        url: siteUrl,
        inLanguage: "id-ID",
        publisher: {
          "@id": `${siteUrl}/#organization`,
        },
      },
    ],
  }
}

export function buildSoftwareApplicationJsonLd(pricingEnabled = false) {
  const siteUrl = getSiteUrl()
  const offers = pricingEnabled
    ? [
        {
          "@type": "Offer",
          name: `Paket Gratis (1–${tierLimits.free.maxRooms} Kamar)`,
          price: String(tierPrices.free.monthly),
          priceCurrency: "IDR",
          availability: "https://schema.org/InStock",
          url: `${siteUrl}/harga`,
        },
        {
          "@type": "Offer",
          name: `Paket Starter (hingga ${tierLimits.starter.maxRooms} Kamar)`,
          price: String(tierPrices.starter.monthly),
          priceCurrency: "IDR",
          availability: "https://schema.org/InStock",
          url: `${siteUrl}/harga`,
        },
        {
          "@type": "Offer",
          name: `Paket Growth (hingga ${tierLimits.growth.maxRooms} Kamar)`,
          price: String(tierPrices.growth.monthly),
          priceCurrency: "IDR",
          availability: "https://schema.org/InStock",
          url: `${siteUrl}/harga`,
        },
        {
          "@type": "Offer",
          name: "Paket Pro (Kamar Tak Terbatas)",
          price: String(tierPrices.pro.monthly),
          priceCurrency: "IDR",
          availability: "https://schema.org/InStock",
          url: `${siteUrl}/harga`,
        },
      ]
    : {
        "@type": "Offer",
        name: "Akses Gratis Penuh (Tanpa Batas Kamar)",
        price: "0",
        priceCurrency: "IDR",
        availability: "https://schema.org/InStock",
        url: siteUrl,
      }

  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${siteUrl}/#software`,
    name: SITE_NAME,
    alternateName: ["BotKos App", "BotKos Indonesia", "Kosly"],
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Property Management Software",
    operatingSystem: "Web, WhatsApp, Telegram",
    inLanguage: "id-ID",
    url: siteUrl,
    image: `${siteUrl}${DEFAULT_OG_IMAGE_PATH}`,
    screenshot: `${siteUrl}${DEFAULT_OG_IMAGE_PATH}`,
    description:
      "Aplikasi manajemen kamar dan penyewa kos untuk pemilik kos di Indonesia. Catat kamar real-time, pantau piutang sewa, dan kirim pengingat tagihan otomatis via WhatsApp & Telegram tanpa penyewa perlu install aplikasi.",
    publisher: {
      "@id": `${siteUrl}/#organization`,
    },
    offers,
    featureList: [
      "Dashboard status kamar kos real-time (lunas, menunggu review, telat, kosong) dengan proteksi anti double-booking",
      "Integrasi bot resmi WhatsApp Cloud API (7 template UTILITY disetujui Meta berbasis opt-in) dan Telegram Bot API",
      "Asisten AI interaktif bahasa Indonesia di WhatsApp & Telegram (cek status, tunggakan, laporan PDF, panduan interaktif, dan tambah kamar pintar setara 17 field web + foto; 0% PII penyewa dikirim ke AI)",
      "Pengingat jatuh tempo sewa, tunggakan, dan pelunasan DP otomatis untuk penyewa yang telah opt-in",
      "Link pendaftaran dan upload bukti transfer online tanpa penyewa perlu install aplikasi",
      "Verifikasi pembayaran 1-klik dari dashboard atau langsung lewat chat bot",
      "Estimasi kas bulanan dan laporan PDF berkop surat otomatis",
    ],
  }
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  const siteUrl = getSiteUrl()
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => {
      const normalizedPath = item.path === "/" ? "" : item.path.startsWith("/") ? item.path : `/${item.path}`
      return {
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        item: `${siteUrl}${normalizedPath}`,
      }
    }),
  }
}
