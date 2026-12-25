export const WINDOW_MS = 24 * 60 * 60 * 1000
export const WINDOW_SAFETY_MS = 30 * 60 * 1000
export const TEMPLATE_LANGUAGE = "id" as const

export type WhatsAppTemplateKind =
  | "owner_new_application"
  | "owner_application_reminder"
  | "owner_dp_claim"
  | "tenant_application_accepted"
  | "tenant_application_update"
  | "tenant_hold_reminder"
  | "tenant_review_invite"
  | "tenant_payment_received"
  | "tenant_rent_reminder"
  | "tenant_payment_confirmed"
  | "tenant_payment_rejected"
  | "tenant_rent_overdue"
  | "tenant_dp_settlement_reminder"
  | "owner_payment_proof_uploaded"

type TemplateDefinition = {
  name: string
  language: typeof TEMPLATE_LANGUAGE
  category: "UTILITY"
  params: readonly string[]
  headerMedia?: "image"
  fallbackText: (params: Record<string, string>) => string
}

const fallback = (text: string) => () => text

export const TEMPLATE_REGISTRY: Record<WhatsAppTemplateKind, TemplateDefinition> = {
  owner_new_application: { name: "bk_owner_new_application", language: TEMPLATE_LANGUAGE, category: "UTILITY", params: ["kos", "kamar", "kode"], fallbackText: fallback("Pengajuan sewa baru") },
  owner_application_reminder: { name: "bk_owner_application_reminder", language: TEMPLATE_LANGUAGE, category: "UTILITY", params: ["kode", "kos", "jam"], fallbackText: fallback("Pengingat pengajuan sewa") },
  owner_dp_claim: { name: "bk_owner_dp_claim", language: TEMPLATE_LANGUAGE, category: "UTILITY", params: ["kode", "kos"], fallbackText: fallback("Klaim DP pengajuan sewa") },
  tenant_application_accepted: { name: "bk_tenant_application_accepted", language: TEMPLATE_LANGUAGE, category: "UTILITY", params: ["kode", "batasWaktu"], fallbackText: fallback("Pengajuan diterima") },
  tenant_application_update: { name: "bk_tenant_application_update", language: TEMPLATE_LANGUAGE, category: "UTILITY", params: ["kode"], fallbackText: fallback("Pembaruan pengajuan sewa") },
  tenant_hold_reminder: { name: "bk_tenant_hold_reminder", language: TEMPLATE_LANGUAGE, category: "UTILITY", params: ["kode", "batasWaktu"], fallbackText: fallback("Pengingat penahanan kamar") },
  tenant_review_invite: { name: "bk_tenant_review_invite", language: TEMPLATE_LANGUAGE, category: "UTILITY", params: ["kos"], fallbackText: fallback("Undangan ulasan") },
  tenant_payment_received: { name: "bukti_bayar_diterima", language: TEMPLATE_LANGUAGE, category: "UTILITY", headerMedia: "image", params: ["nama", "kos", "kamar", "nominal"], fallbackText: fallback("Bukti pembayaran diterima dan menunggu verifikasi pemilik kos") },
  tenant_rent_reminder: { name: "pengingat_sewa", language: TEMPLATE_LANGUAGE, category: "UTILITY", params: ["nama", "kos", "kamar", "nominal", "jatuhTempo"], fallbackText: fallback("Pengingat jatuh tempo sewa kos") },
  tenant_payment_confirmed: { name: "pembayaran_dikonfirmasi", language: TEMPLATE_LANGUAGE, category: "UTILITY", params: ["nama", "kos", "kamar", "nominal"], fallbackText: fallback("Pembayaran Anda telah dikonfirmasi pemilik kos") },
  tenant_payment_rejected: { name: "pembayaran_ditolak", language: TEMPLATE_LANGUAGE, category: "UTILITY", params: ["nama", "kos", "kamar", "nominal", "alasan"], fallbackText: fallback("Bukti pembayaran Anda belum dapat diverifikasi") },
  tenant_rent_overdue: { name: "pengingat_tunggakan", language: TEMPLATE_LANGUAGE, category: "UTILITY", params: ["nama", "kos", "kamar", "nominal", "jatuhTempo"], fallbackText: fallback("Tagihan sewa Anda telah melewati jatuh tempo") },
  tenant_dp_settlement_reminder: { name: "pengingat_pelunasan_dp", language: TEMPLATE_LANGUAGE, category: "UTILITY", params: ["nama", "kos", "kamar", "nominal", "jatuhTempo"], fallbackText: fallback("Pengingat pelunasan booking DP kamar kos") },
  owner_payment_proof_uploaded: { name: "notif_bukti_bayar_owner", language: TEMPLATE_LANGUAGE, category: "UTILITY", params: ["kos", "nama", "kamar", "nominal", "kode"], fallbackText: fallback("Ada bukti pembayaran baru menunggu verifikasi") },
}

export const isWindowOpen = (lastInboundAt: number | undefined, now: number) => Boolean(lastInboundAt && now - lastInboundAt < WINDOW_MS - WINDOW_SAFETY_MS)

export const sanitizeTemplateParam = (value: string, label: string, maxLength = 60) => {
  const sanitized = value.replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim().slice(0, maxLength).trim()
  if (!sanitized) throw new Error(`Parameter template ${label} tidak boleh kosong.`)
  return sanitized
}

export const buildTemplatePayload = (
  kind: WhatsAppTemplateKind,
  params: Record<string, string>,
  buttonParam?: string,
  headerImageUrl?: string
) => {
  const definition = TEMPLATE_REGISTRY[kind]
  const body = definition.params.map((key) => ({ type: "text", text: sanitizeTemplateParam(params[key] ?? "", key, key === "kos" || key === "alasan" ? 200 : 60) }))
  const components: Array<Record<string, unknown>> = []
  if (definition.headerMedia === "image") {
    const cleanUrl = headerImageUrl?.trim() ?? ""
    if (!/^https?:\/\/\S+$/i.test(cleanUrl)) throw new Error("Header gambar template wajib berupa URL yang valid.")
    components.push({ type: "header", parameters: [{ type: "image", image: { link: cleanUrl } }] })
  }
  components.push({ type: "body", parameters: body })
  if (kind === "tenant_review_invite") {
    if (!buttonParam) throw new Error("Parameter tombol URL ulasan wajib diisi.")
    components.push({ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: sanitizeTemplateParam(buttonParam, "token", 200) }] })
  }
  return { name: definition.name, language: { code: definition.language }, components }
}
