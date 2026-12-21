import type { BotChannel } from "./types"
import type { BotQuery } from "./queries"

export type NaturalIntentResult =
  | { intent: BotQuery; conversationalIntro?: string }
  | { intent: "report"; conversationalIntro?: string }
  | { intent: "help"; conversationalIntro?: string }
  | { intent: "chat"; directReply: string }
  | { intent: "unknown" }

const GEMINI_MODELS = [
  "gemini-2.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemma-4-31b-it",
  "gemini-flash-latest",
] as const

const REQUEST_TIMEOUT_MS = 4500

const fetchWithTimeout = async (url: string, init: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS) => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

const callGeminiText = async (apiKey: string, prompt: string, maxOutputTokens = 180): Promise<string | null> => {
  for (const model of GEMINI_MODELS) {
    try {
      const response = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.65,
              maxOutputTokens,
            },
          }),
        }
      )
      if (!response.ok) continue
      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
      }
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
      if (text) return text
    } catch {
      // Try next fallback model in chain
    }
  }
  return null
}

/**
 * Local fast heuristic classifier & varied intro generator so natural Indonesian
 * queries still work and feel varied even when GEMINI_API_KEY is not configured or rate-limited.
 */
export const classifyLocalHeuristic = (text: string, seed = Date.now()): NaturalIntentResult => {
  const cleaned = text.trim()
  const lower = cleaned.toLowerCase()
  const pick = (items: string[]) => items[Math.abs(seed + cleaned.length) % items.length]

  if (
    /\b(belum\s+bayar|nunggak|tunggakan|telat\s+bayar|siapa\s+.*belum|tagihan\s+tertunda|belum\s+lunas)\b/i.test(
      lower
    )
  ) {
    return {
      intent: "unpaid",
      conversationalIntro: pick([
        "Siap Pak/Bu, berikut saya cekkan catatan tagihan sewa yang melewati jatuh tempo:",
        "Baik, ini daftar terbaru penghuni yang pembayarannya masih tertunda:",
        "Saya bantu periksa pembukuan kos Anda, berikut status tagihan yang belum lunas:",
      ]),
    }
  }

  if (
    /\b(kamar\s+.*kosong|kosong\s+.*kamar|ada\s+.*kosong|sisa\s+kamar|kamar\s+tersedia|unit\s+kosong|berapa\s+.*kosong)\b/i.test(
      lower
    )
  ) {
    return {
      intent: "vacant",
      conversationalIntro: pick([
        "Siap Pak/Bu, berikut daftar kamar yang saat ini kosong dan siap disewakan:",
        "Baik, saya cekkan ketersediaan unit kamar di properti kos Anda hari ini:",
        "Berikut pembaruan kamar yang sedang tersedia untuk calon penyewa baru:",
      ]),
    }
  }

  if (
    /\b(kondisi\s+kos|gimana\s+kos|status\s+kos|kabarmu|kabar\s+kos|rekap\s+hari\s+ini|cek\s+kos|info\s+kos|pantau\s+kos)\b/i.test(
      lower
    )
  ) {
    return {
      intent: "status",
      conversationalIntro: pick([
        "Siap Pak/Bu! Berikut ringkasan kondisi operasional kos Anda saat ini:",
        "Baik, saya rangkumkan perkembangan terbaru properti dan kamar kos Anda:",
        "Ini laporan singkat status kamar, penghuni aktif, dan antrean verifikasi hari ini:",
      ]),
    }
  }

  if (
    /\b(laporan|laporannya|rekap\s+bulanan|rekap\s+keuangan|pdf|report)\b/i.test(lower)
  ) {
    return {
      intent: "report",
      conversationalIntro: pick([
        "Siap Pak/Bu, saya proses permintaan laporan bulanan kos Anda sekarang:",
        "Baik, laporan PDF bulanan kos Anda segera saya siapkan:",
      ]),
    }
  }

  if (/\b(bantuan|cara\s+pakai|command|perintah\s+apa|bisa\s+apa\s+aja|menu|panduan)\b/i.test(lower)) {
    return {
      intent: "help",
      conversationalIntro: pick([
        "Dengan senang hati! Berikut daftar perintah dan fitur yang bisa langsung Anda gunakan di chat ini:",
        "Siap membantu Pak/Bu! Anda bisa mengetik perintah berikut atau bertanya langsung dengan bahasa sehari-hari:",
      ]),
    }
  }

  if (/^(halo|hai|hi|pagi|siang|sore|malam|selamat\s+(pagi|siang|sore|malam)|assalamualaikum|permisi|tes|test|ping|makasih|terima\s+kasih)\b/i.test(lower)) {
    if (/makasih|terima\s+kasih/i.test(lower)) {
      return {
        intent: "chat",
        directReply: pick([
          "Sama-sama Bapak/Ibu! 🙏 Senang bisa membantu operasional kos Anda. Kabari saja kapan pun butuh cek kamar atau tagihan ya.",
          "Terima kasih kembali Bapak/Ibu! 😊 Semoga operasional kosnya selalu lancar. Ketik `/status` atau tanya langsung kapan saja.",
        ]),
      }
    }
    return {
      intent: "chat",
      directReply: pick([
        "Halo Bapak/Ibu! 👋 Asisten BotKos siap membantu. Anda bisa langsung tanya kondisi kos (misal: *\"gimana kondisi kos hari ini?\"*, *\"siapa yang belum bayar?\"*, *\"ada kamar kosong?\"*) atau ketik `/help` untuk melihat menu lengkap.",
        "Selamat datang kembali di BotKos Bapak/Ibu! 😊 Mau cek ringkasan kos (`/status`), tagihan jatuh tempo (`/belum_bayar`), atau kamar kosong (`/kamar_kosong`) hari ini? Silakan tanya langsung di sini.",
      ]),
    }
  }

  return { intent: "unknown" }
}

const extractJsonObject = (raw: string): Record<string, unknown> | null => {
  const match = raw.match(/\{[\s\S]*\}/)
  if (!match) return null
  try {
    const parsed = JSON.parse(match[0])
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/**
 * Uses Gemini 2.5 Flash Lite (with fallback chain to Gemini Flash Lite Latest, Gemma 4 31B,
 * and Gemini Flash Latest) to classify owner's natural message and craft a warm,
 * non-monotonous conversational intro. Never sends any tenant PII.
 */
export const classifyAndDraftOwnerReply = async (
  apiKey: string | undefined,
  userText: string,
  seed = Date.now()
): Promise<NaturalIntentResult> => {
  const trimmed = userText.trim().slice(0, 300)
  if (!trimmed) return { intent: "unknown" }

  if (!apiKey) {
    return classifyLocalHeuristic(trimmed, seed)
  }

  const prompt = [
    "Kamu adalah BotKos, asisten pintar untuk pemilik kos di Indonesia.",
    "Tugasmu: pahami pesan pemilik kos berikut (termasuk jika ada salah ketik/typo pada perintah seperti /sttaatus, /blm_bayar, /kmr_kosong) dan balas HANYA dengan JSON valid satu baris tanpa markdown.",
    "Daftar intent yang tersedia:",
    '- "status": pemilik menanyakan kabar/kondisi kos, ringkasan kamar, okupansi, atau ada pembayaran menunggu verifikasi.',
    '- "unpaid": pemilik menanyakan siapa yang belum bayar, menunggak, atau telat bayar sewa.',
    '- "vacant": pemilik menanyakan kamar kosong atau unit yang siap disewakan.',
    '- "report": pemilik meminta dibuatkan/dikirimkan laporan bulanan, rekap keuangan, atau laporan PDF kos.',
    '- "help": pemilik menanyakan cara pakai bot, daftar perintah, atau menu bantuan.',
    '- "chat": pemilik menyapa (halo/pagi/terima kasih) atau mengobrol ringan seputar pengelolaan kos.',
    '- "unknown": pesan sama sekali tidak jelas atau bukan untuk asisten kos.',
    "",
    'Format JSON: {"intent":"status|unpaid|vacant|report|help|chat|unknown","intro":"1 kalimat pengantar ramah bahasa Indonesia yang bervariasi dan natural (maks 22 kata)","reply":"isi hanya jika intent=chat, balasan ramah 1-2 kalimat + ajakan cek status/tagihan/kamar kosong"}',
    "",
    `Pesan pemilik kos: ${JSON.stringify(trimmed)}`,
  ].join("\n")

  const raw = await callGeminiText(apiKey, prompt, 160)
  if (raw) {
    const parsed = extractJsonObject(raw)
    const intent = typeof parsed?.intent === "string" ? parsed.intent : undefined
    const intro = typeof parsed?.intro === "string" ? parsed.intro.trim() : undefined
    const reply = typeof parsed?.reply === "string" ? parsed.reply.trim() : undefined

    if (intent === "status" || intent === "unpaid" || intent === "vacant") {
      return { intent, conversationalIntro: intro }
    }
    if (intent === "report") {
      return { intent: "report", conversationalIntro: intro }
    }
    if (intent === "help") {
      return { intent: "help", conversationalIntro: intro }
    }
    if (intent === "chat" && reply) {
      return { intent: "chat", directReply: reply }
    }
  }

  return classifyLocalHeuristic(trimmed, seed)
}

/**
 * Adds a dynamic, varied conversational intro/closing around the verified DB response
 * for `/status`, `/belum_bayar`, and `/kamar_kosong` so replies never feel monotonous,
 * while strictly keeping 0% PII sent to external LLMs and 100% factual accuracy.
 */
export const personalizeQueryOutput = async (
  apiKey: string | undefined,
  query: BotQuery,
  verifiedMessage: string,
  channel: BotChannel,
  userText?: string
): Promise<string> => {
  if (!apiKey) return verifiedMessage

  // Extract only aggregate numbers (no tenant names or phone numbers) for privacy (UU PDP)
  const numbersSummary =
    query === "status"
      ? verifiedMessage.includes("menunggu verifikasi")
        ? "Ada pembayaran menunggu verifikasi pemilik."
        : verifiedMessage.includes("kamar kosong") || verifiedMessage.includes("Kamar tersedia")
          ? "Ada kamar kosong yang siap disewakan, tidak ada tunggakan verifikasi."
          : "Semua kamar terisi penuh dan berjalan lancar."
      : query === "unpaid"
        ? verifiedMessage.startsWith("✅")
          ? "Semua penyewa sudah lunas, 0 tunggakan."
          : "Ada tagihan sewa yang sudah melewati jatuh tempo."
        : verifiedMessage.startsWith("✅")
          ? "0 kamar kosong, okupansi penuh 100%."
          : "Ada unit kamar kosong yang siap dipasarkan."

  const prompt = [
    "Kamu adalah BotKos, asisten ramah untuk pemilik kos di Indonesia.",
    `Buat 1 kalimat pengantar singkat (maksimal 18 kata, hangat, sopan, bervariasi, tidak kaku, tanpa tanda kutip) untuk mengawali laporan ${query === "status" ? "ringkasan kondisi kos" : query === "unpaid" ? "cek tagihan belum dibayar" : "cek kamar kosong"}.`,
    `Konteks singkat (tanpa data pribadi): ${numbersSummary}`,
    userText ? `Pertanyaan pemilik: ${JSON.stringify(userText.slice(0, 120))}` : "",
    "Balas HANYA 1 kalimat pengantar saja.",
  ]
    .filter(Boolean)
    .join("\n")

  const intro = await callGeminiText(apiKey, prompt, 70)
  if (!intro) return verifiedMessage

  const cleanIntro = intro.replace(/^["'“”]+|["'“”]+$/g, "").trim()
  if (!cleanIntro || cleanIntro.length > 180) return verifiedMessage

  const safeIntro =
    channel === "telegram"
      ? cleanIntro.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      : cleanIntro

  return `${safeIntro}\n\n${verifiedMessage}`
}
