import type { BotChannel } from "./types"
import type { BotQuery } from "./queries"

export type NaturalIntentResult =
  | { intent: BotQuery; conversationalIntro?: string }
  | { intent: "report"; conversationalIntro?: string }
  | { intent: "add_room"; conversationalIntro?: string }
  | { intent: "capabilities"; conversationalIntro?: string }
  | { intent: "help"; conversationalIntro?: string }
  | { intent: "chat"; directReply: string }
  | { intent: "unknown" }

export type ExtractedRoomFields = {
  roomNumber?: string
  monthlyRent?: number
  annualRent?: number
  depositFee?: number
  dpAmount?: number
  dp_max_days?: number
  floor?: string
  roomType?: string
  sizeSqm?: number
  maxOccupants?: number
  genderCategory?: "male" | "female" | "mixed"
  bathroomType?: "private" | "shared" | "none"
  electricityStatus?: "included" | "metered" | "excluded"
  bedSize?: string
  bathroomFacilities?: string[]
  furnitureElectronics?: string[]
  additionalFees?: string
  description?: string
}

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

  if (
    /\b(tambah(?:kan)?\s+kamar|nambah\s+kamar|buat(?:kan)?\s+kamar|input\s+kamar|daftar(?:kan)?\s+kamar|kamar\s+baru)\b/i.test(
      lower
    )
  ) {
    return {
      intent: "add_room",
      conversationalIntro: pick([
        "Siap Pak/Bu, saya bantu catat kamar barunya:",
        "Baik, mari kita tambahkan kamar barunya:",
      ]),
    }
  }

  if (
    /\b(bisa\s+apa|bisa\s+bantu\s+apa|fitur(?:nya)?\s+apa|cara\s+pakai(?:nya)?|fungsi\s+bot|bot\s+ini\s+untuk\s+apa|kegunaan)\b/i.test(
      lower
    )
  ) {
    return {
      intent: "capabilities",
    }
  }

  if (/\b(bantuan|command|perintah\s+apa|menu|panduan)\b/i.test(lower)) {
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
    '- "add_room": pemilik ingin menambah, membuat, atau menginput kamar baru (misal: "tambah kamar 204 harga 1,5jt").',
    '- "capabilities": pemilik bertanya bot ini bisa apa saja, fiturnya apa, atau cara pakainya secara umum.',
    '- "help": pemilik secara spesifik meminta daftar command/perintah teknis.',
    '- "chat": pemilik menyapa (halo/pagi/terima kasih) atau mengobrol ringan seputar pengelolaan kos.',
    '- "unknown": pesan sama sekali tidak jelas atau bukan untuk asisten kos.',
    "",
    'Format JSON: {"intent":"status|unpaid|vacant|report|add_room|capabilities|help|chat|unknown","intro":"1 kalimat pengantar ramah bahasa Indonesia yang bervariasi dan natural (maks 22 kata)","reply":"isi hanya jika intent=chat, balasan ramah 1-2 kalimat + ajakan cek status/tagihan/kamar kosong"}',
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
    if (intent === "add_room") {
      return { intent: "add_room", conversationalIntro: intro }
    }
    if (intent === "capabilities") {
      return { intent: "capabilities", conversationalIntro: intro }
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


const parseIndonesianMoney = (raw: string): number | undefined => {
  const cleaned = raw.trim().toLowerCase().replace(/^rp\.?\s*/i, "")
  const jutaMatch = cleaned.match(/^(\d+(?:[.,]\d+)?)\s*(?:juta|jt)\b/)
  if (jutaMatch) {
    const num = Number(jutaMatch[1].replace(",", "."))
    if (Number.isFinite(num) && num > 0) return Math.round(num * 1_000_000)
  }
  const ribuMatch = cleaned.match(/^(\d+(?:[.,]\d+)?)\s*(?:ribu|rb|k)\b/)
  if (ribuMatch) {
    const num = Number(ribuMatch[1].replace(",", "."))
    if (Number.isFinite(num) && num > 0) return Math.round(num * 1_000)
  }
  const digits = cleaned.replace(/[^0-9]/g, "")
  if (!digits) return undefined
  const num = Number(digits)
  return Number.isSafeInteger(num) && num >= 1000 ? num : undefined
}

const KNOWN_FURNITURE = [
  "AC",
  "Wi-Fi",
  "WiFi",
  "Lemari",
  "Meja",
  "Kursi",
  "TV",
  "Kulkas",
  "Kipas Angin",
  "Kipas",
  "Kasur",
  "Bantal",
  "Guling",
  "Cermin",
  "Dispenser",
  "Jendela",
  "Balkon",
]

const KNOWN_BATHROOM_FACILITIES = [
  "Shower",
  "Water Heater",
  "Air Panas",
  "Kloset Duduk",
  "Kloset Jongkok",
  "Wastafel",
  "Ember",
  "Gayung",
]

/**
 * Deterministic local parser for Indonesian room descriptions so natural room
 * creation still works reliably when Gemini is unavailable or rate-limited.
 */
export const parseRoomFieldsLocally = (text: string): ExtractedRoomFields => {
  const result: ExtractedRoomFields = {}
  const lower = text.toLowerCase()

  const roomMatch = text.match(/\bkamar\s+(?:no\.?\s*|nomor\s+)?([a-z0-9][a-z0-9-]{0,15})\b/i)
  if (roomMatch && !/^(baru|mandi|kosong|tersedia|ini|tersebut)$/i.test(roomMatch[1])) {
    result.roomNumber = roomMatch[1].trim()
  }

  const annualMatch = text.match(/(?:harga\s+)?(?:per\s*tahun|tahunan|setahun)\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)?\s*(?:juta|jt|ribu|rb|k)?|\d[\d.,]{3,})/i)
  if (annualMatch) result.annualRent = parseIndonesianMoney(annualMatch[1])

  const dpMatch = text.match(/(?:nominal\s+)?\bdp(?:\s+booking)?\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)?\s*(?:juta|jt|ribu|rb|k)?|\d[\d.,]{3,})/i)
  if (dpMatch) result.dpAmount = parseIndonesianMoney(dpMatch[1])

  const depositMatch = text.match(/(?:uang\s+)?\bdeposit\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)?\s*(?:juta|jt|ribu|rb|k)?|\d[\d.,]{3,})/i)
  if (depositMatch) result.depositFee = parseIndonesianMoney(depositMatch[1])

  const dpDaysMatch = text.match(/(?:pelunasan|maks(?:imal)?\s*hari(?:\s+pelunasan)?)\s*(?:dp\s*)?(\d{1,3})\s*hari/i)
  if (dpDaysMatch) {
    const days = Number(dpDaysMatch[1])
    if (Number.isInteger(days) && days > 0) result.dp_max_days = days
  }

  const monthlyExplicit = text.match(/(?:harga(?:\s+sewa)?(?:\s+per\s*bulan|\s+bulanan)?|sewa(?:\s+bulanan)?)\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)?\s*(?:juta|jt|ribu|rb|k)?|\d[\d.,]{3,})(?:\s*\/\s*(?:bln|bulan))?/i)
  if (monthlyExplicit && !/tahunan|per\s*tahun/i.test(monthlyExplicit[0])) {
    result.monthlyRent = parseIndonesianMoney(monthlyExplicit[1])
  } else {
    const slashMonth = text.match(/(?:rp\.?\s*)?(\d+(?:[.,]\d+)?\s*(?:juta|jt|ribu|rb|k)?|\d[\d.,]{3,})\s*(?:\/\s*(?:bln|bulan)|per\s*bulan)/i)
    if (slashMonth) result.monthlyRent = parseIndonesianMoney(slashMonth[1])
  }

  const floorMatch = text.match(/\blantai\s+([a-z0-9]+)/i)
  if (floorMatch) result.floor = floorMatch[1].trim()

  const sizeDimMatch = text.match(/\b(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(?:m|meter)?\b/i)
  if (sizeDimMatch) {
    const a = Number(sizeDimMatch[1].replace(",", "."))
    const b = Number(sizeDimMatch[2].replace(",", "."))
    if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0) result.sizeSqm = Math.round(a * b * 10) / 10
  } else {
    const sizeSqmMatch = text.match(/(?:ukuran|luas)?\s*(\d+(?:[.,]\d+)?)\s*(?:m2|m²|meter\s*persegi)/i)
    if (sizeSqmMatch) {
      const sqm = Number(sizeSqmMatch[1].replace(",", "."))
      if (Number.isFinite(sqm) && sqm > 0) result.sizeSqm = sqm
    }
  }

  const occMatch = text.match(/(?:kapasitas|maks(?:imal)?)\s*(\d)\s*(?:orang|penghuni|org)/i)
  if (occMatch) result.maxOccupants = Number(occMatch[1])

  if (/\b(putra|pria|cowok|laki-laki)\b/i.test(lower)) result.genderCategory = "male"
  else if (/\b(putri|wanita|cewek|perempuan)\b/i.test(lower)) result.genderCategory = "female"
  else if (/\b(campur|mixed)\b/i.test(lower)) result.genderCategory = "mixed"

  if (/\b(kamar\s*mandi\s*dalam|km\s*dalam|private\s*bath)/i.test(lower)) result.bathroomType = "private"
  else if (/\b(kamar\s*mandi\s*luar|km\s*luar|shared\s*bath)/i.test(lower)) result.bathroomType = "shared"
  else if (/\b(tanpa\s*kamar\s*mandi|tidak\s*ada\s*kamar\s*mandi)/i.test(lower)) result.bathroomType = "none"

  if (/\blistrik\s*(?:sudah\s*)?(?:termasuk|include|gratis|free)\b/i.test(lower)) result.electricityStatus = "included"
  else if (/\b(?:listrik\s*)?(?:meteran|token|prabayar)\b/i.test(lower)) result.electricityStatus = "metered"
  else if (/\blistrik\s*(?:terpisah|tidak\s*termasuk|exclude)\b/i.test(lower)) result.electricityStatus = "excluded"

  const bedMatch = text.match(/\bkasur\s+(single|double|queen|king|springbed|90x200|120x200|160x200|180x200)\b/i)
  if (bedMatch) result.bedSize = bedMatch[1].charAt(0).toUpperCase() + bedMatch[1].slice(1).toLowerCase()

  const typeMatch = text.match(/\btipe\s+(?:kamar\s+)?([a-z0-9 ]{2,25}?)(?=,|\.|;|\blantai\b|\bharga\b|$)/i)
  if (typeMatch) result.roomType = typeMatch[1].trim()

  const furniture = KNOWN_FURNITURE.filter((item) => new RegExp(`\\b${item.replace("-", "[- ]?")}\\b`, "i").test(text))
  if (furniture.length) result.furnitureElectronics = Array.from(new Set(furniture.map((item) => (item.toLowerCase() === "wifi" ? "Wi-Fi" : item))))

  const bathFac = KNOWN_BATHROOM_FACILITIES.filter((item) => new RegExp(`\\b${item}\\b`, "i").test(text))
  if (bathFac.length) result.bathroomFacilities = Array.from(new Set(bathFac))

  return result
}

const positiveNumber = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value) : undefined

const cleanString = (value: unknown, maxLen = 120): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, maxLen) : undefined

const cleanStringArray = (value: unknown): string[] | undefined => {
  if (!Array.isArray(value)) return undefined
  const items = value.map((item) => (typeof item === "string" ? item.trim() : "")).filter(Boolean).slice(0, 20)
  return items.length ? Array.from(new Set(items)) : undefined
}

/**
 * Extracts structured room fields from natural Indonesian owner chat using Gemini,
 * falling back to deterministic local parsing when Gemini is unavailable.
 */
export const extractRoomFieldsFromText = async (
  apiKey: string | undefined,
  userText: string
): Promise<ExtractedRoomFields> => {
  const local = parseRoomFieldsLocally(userText)
  const trimmed = userText.trim().slice(0, 500)
  if (!apiKey || !trimmed) return local

  const prompt = [
    "Kamu adalah parser data kamar kos BotKos. Ekstrak HANYA field yang benar-benar disebut pada pesan pemilik kos.",
    "Balas HANYA dengan 1 objek JSON valid tanpa markdown. Jangan mengarang nilai yang tidak disebut.",
    "Schema JSON (semua opsional, isi hanya jika disebut):",
    '{ "roomNumber": string, "monthlyRent": number (Rupiah penuh misal 1500000), "annualRent": number, "depositFee": number, "dpAmount": number, "dp_max_days": number, "floor": string, "roomType": string, "sizeSqm": number (jika 3x4 hitung 12), "maxOccupants": number, "genderCategory": "male"|"female"|"mixed", "bathroomType": "private"|"shared"|"none", "electricityStatus": "included"|"metered"|"excluded", "bedSize": string, "bathroomFacilities": string[], "furnitureElectronics": string[], "additionalFees": string, "description": string }',
    "",
    `Pesan pemilik kos: ${JSON.stringify(trimmed)}`,
  ].join("\n")

  const raw = await callGeminiText(apiKey, prompt, 260)
  if (!raw) return local
  const parsed = extractJsonObject(raw)
  if (!parsed) return local

  const ai: ExtractedRoomFields = {
    ...(cleanString(parsed.roomNumber, 40) ? { roomNumber: cleanString(parsed.roomNumber, 40) } : {}),
    ...(positiveNumber(parsed.monthlyRent) ? { monthlyRent: positiveNumber(parsed.monthlyRent) } : {}),
    ...(positiveNumber(parsed.annualRent) ? { annualRent: positiveNumber(parsed.annualRent) } : {}),
    ...(typeof parsed.depositFee === "number" && parsed.depositFee >= 0 ? { depositFee: Math.round(parsed.depositFee) } : {}),
    ...(positiveNumber(parsed.dpAmount) ? { dpAmount: positiveNumber(parsed.dpAmount) } : {}),
    ...(positiveNumber(parsed.dp_max_days) ? { dp_max_days: positiveNumber(parsed.dp_max_days) } : {}),
    ...(cleanString(parsed.floor, 20) ? { floor: cleanString(parsed.floor, 20) } : {}),
    ...(cleanString(parsed.roomType, 60) ? { roomType: cleanString(parsed.roomType, 60) } : {}),
    ...(typeof parsed.sizeSqm === "number" && parsed.sizeSqm > 0 ? { sizeSqm: Math.round(parsed.sizeSqm * 10) / 10 } : {}),
    ...(positiveNumber(parsed.maxOccupants) ? { maxOccupants: positiveNumber(parsed.maxOccupants) } : {}),
    ...(parsed.genderCategory === "male" || parsed.genderCategory === "female" || parsed.genderCategory === "mixed" ? { genderCategory: parsed.genderCategory } : {}),
    ...(parsed.bathroomType === "private" || parsed.bathroomType === "shared" || parsed.bathroomType === "none" ? { bathroomType: parsed.bathroomType } : {}),
    ...(parsed.electricityStatus === "included" || parsed.electricityStatus === "metered" || parsed.electricityStatus === "excluded" ? { electricityStatus: parsed.electricityStatus } : {}),
    ...(cleanString(parsed.bedSize, 40) ? { bedSize: cleanString(parsed.bedSize, 40) } : {}),
    ...(cleanStringArray(parsed.bathroomFacilities) ? { bathroomFacilities: cleanStringArray(parsed.bathroomFacilities) } : {}),
    ...(cleanStringArray(parsed.furnitureElectronics) ? { furnitureElectronics: cleanStringArray(parsed.furnitureElectronics) } : {}),
    ...(cleanString(parsed.additionalFees, 160) ? { additionalFees: cleanString(parsed.additionalFees, 160) } : {}),
    ...(cleanString(parsed.description, 300) ? { description: cleanString(parsed.description, 300) } : {}),
  }

  return { ...local, ...ai }
}
