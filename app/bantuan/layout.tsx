import type { Metadata } from "next"
import { buildBreadcrumbJsonLd, buildPublicMetadata, serializeJsonLd } from "@/lib/seo"

export const metadata: Metadata = buildPublicMetadata({
  title: "Pusat Bantuan",
  description:
    "Pusat bantuan resmi BotKos untuk pemilik dan penyewa kos. Temukan panduan cepat atau kirim tiket dukungan terkait dashboard, bot, dan pembayaran.",
  path: "/bantuan",
})

const breadcrumbLd = serializeJsonLd(
  buildBreadcrumbJsonLd([
    { name: "Beranda", path: "/" },
    { name: "Pusat Bantuan", path: "/bantuan" },
  ])
)

export default function HelpLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: breadcrumbLd }}
      />
      {children}
    </>
  )
}
