export type RoomWizardStep = "room_number" | "monthly_rent" | "photo"
export type RoomWizardInput =
  | { ok: true; value: string | number }
  | { ok: false; message: string }

export const isLikelyWizardQuestion = (input: string): boolean => {
  const normalized = input.trim()
  if (!normalized) return false
  if (normalized.includes("?")) return true
  const words = normalized.split(/\s+/)
  if (
    words.length >= 3 &&
    /\b(apakah|apa\s+bisa|bisa\s+.*(?:tidak|gak|ga|nggak|ngga|engga)|boleh\s+.*(?:tidak|gak|ga)|bagaimana|gimana|kenapa|mengapa|sertakan|upload|unggah|lampirkan|kirim\s+(?:foto|gambar))\b/i.test(
      normalized
    )
  ) {
    return true
  }
  return false
}

export const answerRoomWizardQuestion = (step: "property" | "room_number" | "monthly_rent", input: string): string => {
  const lower = input.toLowerCase()
  const isMediaQuestion = /\b(foto|gambar|image|pic|upload|unggah|sertakan|lampirkan)\b/i.test(lower)
  const isDetailQuestion = /\b(fasilitas|tahunan|dp|deposit|listrik|lantai|ukuran|kasur|ac|wifi)\b/i.test(lower)

  const answer = isMediaQuestion
    ? "Bisa banget! Foto kamar (beserta detail lain seperti harga tahunan, fasilitas, DP, dan listrik) bisa langsung Bapak/Ibu kirim setelah nomor kamar dan harga bulanannya tercatat."
    : isDetailQuestion
      ? "Bisa! Semua detail tambahan (harga tahunan, fasilitas, DP, deposit, listrik, ukuran, dll.) bisa langsung ditambahkan setelah nomor kamar dan harga bulanannya tercatat."
      : "Bapak/Ibu sedang dalam sesi tambah kamar. Kita cukup catat nomor kamar dan harga bulanannya dulu, setelah itu Bapak/Ibu bebas melengkapi detail lain atau mengirim foto kamar."

  const nextPrompt =
    step === "property"
      ? "Silakan balas dengan *nomor properti* dari daftar di atas."
      : step === "room_number"
        ? "Sekarang, *nomor atau nama kamarnya* apa? _(Contoh: 101, A2, atau VIP 1)_"
        : "Sekarang, berapa *harga sewa per bulannya*? _(Contoh: 1500000 atau 1,5jt)_"

  return `💡 ${answer}\n\n${nextPrompt}\n\n_Ketik BATAL kapan saja untuk membatalkan._`
}

export const parseRoomWizardInput = (step: RoomWizardStep, input: string): RoomWizardInput => {
  const normalized = input.trim()
  if (step === "room_number") {
    if (isLikelyWizardQuestion(normalized)) {
      return { ok: false, message: answerRoomWizardQuestion("room_number", normalized) }
    }
    const wordCount = normalized.split(/\s+/).length
    if (wordCount > 5) {
      return {
        ok: false,
        message: "Nomor atau nama kamar terlalu panjang. Cukup tulis singkat seperti 101, A2, atau VIP 1 (atau ketik BATAL).",
      }
    }
    return normalized.length > 0 && normalized.length <= 80
      ? { ok: true, value: normalized }
      : { ok: false, message: "Nomor atau nama kamar wajib diisi." }
  }
  if (step === "monthly_rent") {
    const lower = normalized.toLowerCase().replace(/^rp\.?\s*/i, "")
    const juta = lower.match(/^(\d+(?:[.,]\d+)?)\s*(?:juta|jt)$/)
    if (juta) {
      const value = Math.round(Number(juta[1].replace(",", ".")) * 1_000_000)
      if (Number.isSafeInteger(value) && value > 0) return { ok: true, value }
    }
    const ribu = lower.match(/^(\d+(?:[.,]\d+)?)\s*(?:ribu|rb|k)$/)
    if (ribu) {
      const value = Math.round(Number(ribu[1].replace(",", ".")) * 1_000)
      if (Number.isSafeInteger(value) && value > 0) return { ok: true, value }
    }
    const digits = normalized.replace(/[^0-9]/g, "")
    const value = Number(digits)
    return Number.isSafeInteger(value) && value > 0
      ? { ok: true, value }
      : { ok: false, message: "Harga sewa harus berupa angka lebih dari 0, misalnya 1500000." }
  }
  return normalized.toLowerCase() === "lewati"
    ? { ok: true, value: "skip" }
    : { ok: false, message: 'Kirim foto kamar atau ketik "lewati" untuk melanjutkan.' }
}
