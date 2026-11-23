import type { Metadata } from "next"
import { Public_Sans } from "next/font/google"
import "./globals.css"
import { ConvexProvider } from "@/components/convex-provider"
import { SessionRouteGuard } from "@/components/botkos/session-route-guard"
import { PostHogProvider } from "@/components/posthog-provider"
import { getSiteUrl } from "@/lib/siteUrl"
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_PATH,
  SITE_NAME,
  buildOrganizationAndWebsiteJsonLd,
  serializeJsonLd,
} from "@/lib/seo"

const publicSans = Public_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-public-sans",
  display: "swap",
})

const siteUrl = getSiteUrl()
const rootDescription =
  "Aplikasi manajemen kamar & penyewa kos Indonesia. Pantau status kamar, piutang sewa, dan kirim pengingat tagihan otomatis via WhatsApp & Telegram."

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "BotKos | Aplikasi Manajemen Kamar & Penyewa Kos Indonesia",
    template: "%s | BotKos",
  },
  description: rootDescription,
  icons: {
    icon: [
      { url: "/icon.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/icon.png",
    apple: [
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    title: "BotKos | Aplikasi Manajemen Kamar & Penyewa Kos Indonesia",
    description: rootDescription,
    url: siteUrl,
    siteName: SITE_NAME,
    locale: "id_ID",
    type: "website",
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "BotKos | Aplikasi Manajemen Kamar & Penyewa Kos Indonesia",
    description: rootDescription,
    images: [DEFAULT_OG_IMAGE_PATH],
  },
}

const serializedOrgWebsiteLd = serializeJsonLd(buildOrganizationAndWebsiteJsonLd())

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="id" className={publicSans.variable} suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializedOrgWebsiteLd }}
        />
      </head>
      <body>
        <PostHogProvider>
          <ConvexProvider>
            <SessionRouteGuard>{children}</SessionRouteGuard>
          </ConvexProvider>
        </PostHogProvider>
      </body>
    </html>
  )
}
