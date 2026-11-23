import { describe, expect, test } from "vitest"
import { buildHelpMessage, buildUnknownCommandMessage, buildWelcomeMessage, buildWhatsAppConnectMessage } from "./help"

describe("bot help messages", () => {
  test("renders Telegram commands and chat ID guidance", () => {
    const message = buildHelpMessage("telegram", "123456789")
    expect(message).toContain("/chatid")
    expect(message).toContain("Chat ID Anda: <code>123456789</code>")
    expect(message).toContain("/tambahkamar")
  })

  test("renders WhatsApp owner commands with slash", () => {
    const message = buildHelpMessage("whatsapp")
    expect(message).toContain("`/help`")
    expect(message).toContain("`/status`")
    expect(message).not.toContain("`status`")
  })

  test("guides users after an unknown message", () => {
    expect(buildUnknownCommandMessage("telegram")).toContain("/help")
    expect(buildUnknownCommandMessage("whatsapp")).toContain("`/help`")
  })

  test("renders WhatsApp connect guidance for both unlinked and linked accounts", () => {
    const unlinked = buildWhatsAppConnectMessage("6281234567890", false)
    expect(unlinked).toContain("6281234567890")
    expect(unlinked).toContain("Dashboard → Pengaturan")
    expect(unlinked).toContain("`/help`")

    const linked = buildWhatsAppConnectMessage("6281234567890", true)
    expect(linked).toContain("6281234567890")
    expect(linked).toContain("Sudah Terhubung")
    expect(linked).toContain("`/status`")
  })
})
