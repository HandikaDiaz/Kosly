import type { Metadata } from "next"
import { LegalPage } from "@/components/legal/LegalPage"
import { dataRightsContent } from "@/content/legal/pages"
import { legalRobots } from "@/content/legal/mode"
import { buildPublicMetadata } from "@/lib/seo"

export const metadata: Metadata = buildPublicMetadata({
  title: "Hak Data",
  description:
    "Informasi hak subjek data pribadi pengguna BotKos sesuai UU PDP Indonesia No. 27 Tahun 2022.",
  path: "/hak-data",
  robots: legalRobots,
})

export default function DataRightsPage() {
  return <LegalPage {...dataRightsContent} />
}
