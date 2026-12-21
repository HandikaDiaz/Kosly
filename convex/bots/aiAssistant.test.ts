import { describe, expect, test } from "vitest"
import { classifyLocalHeuristic } from "./aiAssistant"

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
})
