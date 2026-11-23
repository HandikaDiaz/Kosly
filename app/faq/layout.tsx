import type { Metadata } from "next"
import { FAQ_ITEMS } from "@/lib/faq"
import { buildBreadcrumbJsonLd, buildPublicMetadata, serializeJsonLd } from "@/lib/seo"

export const metadata: Metadata = buildPublicMetadata({
  title: "Tanya Jawab (FAQ) Aplikasi Manajemen Kos",
  description:
    "Jawaban lengkap seputar BotKos: manajemen kamar kos, pengingat sewa otomatis WhatsApp & Telegram, pendaftaran penyewa, keamanan data, dan akses gratis.",
  path: "/faq",
})

export default function FaqLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_ITEMS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  }

  const serializedLd = serializeJsonLd([
    faqJsonLd,
    buildBreadcrumbJsonLd([
      { name: "Beranda", path: "/" },
      { name: "FAQ", path: "/faq" },
    ]),
  ])

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializedLd }}
      />
      {children}
    </>
  )
}
