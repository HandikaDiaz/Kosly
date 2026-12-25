import { describe, expect, test } from "vitest"
import {
  TEMPLATE_LANGUAGE,
  TEMPLATE_REGISTRY,
  WINDOW_MS,
  WINDOW_SAFETY_MS,
  buildTemplatePayload,
  isWindowOpen,
  sanitizeTemplateParam,
} from "./whatsappTemplates"

describe("WhatsApp template registry", () => {
  test("uses the safety window at the 24-hour boundary", () => {
    expect(isWindowOpen(1_000, 1_000 + WINDOW_MS - WINDOW_SAFETY_MS - 1)).toBe(true)
    expect(isWindowOpen(1_000, 1_000 + WINDOW_MS - WINDOW_SAFETY_MS + 1)).toBe(false)
    expect(isWindowOpen(undefined, 1_000)).toBe(false)
  })

  test("sanitizes whitespace and enforces non-empty values", () => {
    expect(sanitizeTemplateParam("  Kos\n\tA    nyaman  ", "kos")).toBe("Kos A nyaman")
    expect(sanitizeTemplateParam("x".repeat(70), "kode", 60)).toHaveLength(60)
    expect(() => sanitizeTemplateParam(" \n\t ", "kode")).toThrow("kode")
  })

  test("maps every kind to the approved Indonesian utility template", () => {
    expect(TEMPLATE_REGISTRY.owner_new_application).toMatchObject({ name: "bk_owner_new_application", language: TEMPLATE_LANGUAGE, category: "UTILITY", params: ["kos", "kamar", "kode"] })
    expect(TEMPLATE_REGISTRY.tenant_review_invite.params).toEqual(["kos"])
    expect(buildTemplatePayload("tenant_review_invite", { kos: "Kos A" }, "token-123")).toEqual({
      name: "bk_tenant_review_invite",
      language: { code: "id" },
      components: [
        { type: "body", parameters: [{ type: "text", text: "Kos A" }] },
        { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: "token-123" }] },
      ],
    })
  })

  test("builds bukti_bayar_diterima payload with image header and 4 body params", () => {
    expect(
      buildTemplatePayload(
        "tenant_payment_received",
        { nama: "Budi", kos: "Kos Melati", kamar: "101", nominal: "Rp 1.500.000" },
        undefined,
        "https://cdn.example.com/proof.jpg"
      )
    ).toEqual({
      name: "bukti_bayar_diterima",
      language: { code: "id" },
      components: [
        { type: "header", parameters: [{ type: "image", image: { link: "https://cdn.example.com/proof.jpg" } }] },
        {
          type: "body",
          parameters: [
            { type: "text", text: "Budi" },
            { type: "text", text: "Kos Melati" },
            { type: "text", text: "101" },
            { type: "text", text: "Rp 1.500.000" },
          ],
        },
      ],
    })
    expect(() =>
      buildTemplatePayload("tenant_payment_received", { nama: "Budi", kos: "Kos Melati", kamar: "101", nominal: "Rp 1.500.000" })
    ).toThrow("Header gambar")
  })

  test("builds pengingat_sewa payload with 5 body params", () => {
    expect(
      buildTemplatePayload("tenant_rent_reminder", {
        nama: "Rina",
        kos: "Kos Melati",
        kamar: "101",
        nominal: "Rp 1.500.000",
        jatuhTempo: "17 Desember 2026",
      })
    ).toEqual({
      name: "pengingat_sewa",
      language: { code: "id" },
      components: [
        {
          type: "body",
          parameters: [
            { type: "text", text: "Rina" },
            { type: "text", text: "Kos Melati" },
            { type: "text", text: "101" },
            { type: "text", text: "Rp 1.500.000" },
            { type: "text", text: "17 Desember 2026" },
          ],
        },
      ],
    })
  })

  test("builds payloads for all 5 newly approved utility templates", () => {
    expect(
      buildTemplatePayload("tenant_payment_confirmed", {
        nama: "Budi",
        kos: "Kos Melati",
        kamar: "101",
        nominal: "Rp 1.500.000",
      })
    ).toMatchObject({ name: "pembayaran_dikonfirmasi", language: { code: "id" } })

    expect(
      buildTemplatePayload("tenant_payment_rejected", {
        nama: "Budi",
        kos: "Kos Melati",
        kamar: "101",
        nominal: "Rp 1.500.000",
        alasan: "Foto bukti transfer buram",
      })
    ).toMatchObject({ name: "pembayaran_ditolak", language: { code: "id" } })

    expect(
      buildTemplatePayload("tenant_rent_overdue", {
        nama: "Rina",
        kos: "Kos Melati",
        kamar: "101",
        nominal: "Rp 1.500.000",
        jatuhTempo: "17 Desember 2026",
      })
    ).toMatchObject({ name: "pengingat_tunggakan", language: { code: "id" } })

    expect(
      buildTemplatePayload("tenant_dp_settlement_reminder", {
        nama: "Andi",
        kos: "Kos Melati",
        kamar: "202",
        nominal: "Rp 1.050.000",
        jatuhTempo: "25 Desember 2026",
      })
    ).toMatchObject({ name: "pengingat_pelunasan_dp", language: { code: "id" } })

    expect(
      buildTemplatePayload("owner_payment_proof_uploaded", {
        kos: "Kos Melati",
        nama: "Budi",
        kamar: "101",
        nominal: "Rp 1.500.000",
        kode: "KSL-AB12CD",
      })
    ).toMatchObject({ name: "notif_bukti_bayar_owner", language: { code: "id" } })
  })
})
