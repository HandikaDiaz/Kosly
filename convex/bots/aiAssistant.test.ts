import { describe, expect, test } from "vitest"
import { classifyLocalHeuristic, parseRoomFieldsLocally } from "./aiAssistant"

describe("aiAssistant local heuristic & natural variation", () => {
  test("maps natural Indonesian unpaid questions to unpaid intent with varied intro", () => {
    const res1 = classifyLocalHeuristic("Siapa aja yang belum bayar bulan ini?", 1)
    const res2 = classifyLocalHeuristic("Ada yang nunggak sewa gak?", 2)
    expect(res1.intent).toBe("unpaid")
    expect(res2.intent).toBe("unpaid")
    if (res1.intent === "unpaid" && res2.intent === "unpaid") {
      expect(res1.conversationalIntro).toBeTruthy()
      expect(res2.conversationalIntro).toBeTruthy()
    }
  })

  test("maps natural vacant room questions to vacant intent", () => {
    const res = classifyLocalHeuristic("Kamar mana yang masih kosong sekarang?", 10)
    expect(res.intent).toBe("vacant")
  })

  test("maps natural status questions to status intent", () => {
    const res = classifyLocalHeuristic("Gimana kondisi kos hari ini?", 20)
    expect(res.intent).toBe("status")
  })

  test("maps natural report requests to report intent", () => {
    const res = classifyLocalHeuristic("Tolong buatkan saya laporannya", 25)
    expect(res.intent).toBe("report")
    if (res.intent === "report") {
      expect(res.conversationalIntro).toBeTruthy()
    }
  })

  test("responds warmly to casual greetings and thanks", () => {
    const hello = classifyLocalHeuristic("Halo selamat pagi min", 30)
    expect(hello.intent).toBe("chat")
    if (hello.intent === "chat") {
      expect(hello.directReply).toContain("BotKos")
    }

    const thanks = classifyLocalHeuristic("Makasih banyak ya", 40)
    expect(thanks.intent).toBe("chat")
  })

  test("separates interactive capabilities question from slash help", () => {
    const res = classifyLocalHeuristic("Bot ini bisa apa aja ya?", 50)
    expect(res.intent).toBe("capabilities")
  })

  test("detects natural add_room intent and parses Indonesian room fields locally", () => {
    const intent = classifyLocalHeuristic("Tambah kamar 204 harga 1,5 juta per bulan", 60)
    expect(intent.intent).toBe("add_room")

    const parsed = parseRoomFieldsLocally(
      "Tambah kamar 204, harga 1,5jt/bln, harga tahunan 16 juta, DP 500rb, deposit 300rb, lantai 2, ukuran 3x4, kamar mandi dalam, listrik meteran, kasur queen, AC, lemari, wifi, putra"
    )
    expect(parsed.roomNumber).toBe("204")
    expect(parsed.monthlyRent).toBe(1_500_000)
    expect(parsed.annualRent).toBe(16_000_000)
    expect(parsed.dpAmount).toBe(500_000)
    expect(parsed.depositFee).toBe(300_000)
    expect(parsed.floor).toBe("2")
    expect(parsed.sizeSqm).toBe(12)
    expect(parsed.bathroomType).toBe("private")
    expect(parsed.electricityStatus).toBe("metered")
    expect(parsed.bedSize).toBe("Queen")
    expect(parsed.genderCategory).toBe("male")
    expect(parsed.furnitureElectronics).toEqual(expect.arrayContaining(["AC", "Lemari", "Wi-Fi"]))
  })
})
