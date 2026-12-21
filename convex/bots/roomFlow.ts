import { internalMutation } from "../_generated/server"
import type { MutationCtx } from "../_generated/server"
import { v } from "convex/values"
import type { Id } from "../_generated/dataModel"
import { createRoomForOwnerInContext } from "../rooms"
import { attachRoomMediaForOwnerInContext } from "../roomMedia"

export type RoomWizardData = {
  propertyId?: Id<"properties">
  roomNumber?: string
  monthlyRent?: number
  floor?: string
  roomType?: string
  sizeSqm?: number
  maxOccupants?: number
  genderCategory?: "male" | "female" | "mixed"
  bathroomType?: "private" | "shared" | "none"
  bathroomFacilities?: string[]
  furnitureElectronics?: string[]
  bedSize?: string
  annualRent?: number
  depositFee?: number
  dpAmount?: number
  dp_max_days?: number
  electricityStatus?: "included" | "metered" | "excluded"
  additionalFees?: string
  description?: string
}

const genderLabels = { male: "Putra", female: "Putri", mixed: "Campur" } as const
const bathroomLabels = { private: "Kamar Mandi Dalam", shared: "Kamar Mandi Luar", none: "Tanpa Kamar Mandi" } as const
const electricityLabels = { included: "Termasuk sewa", metered: "Meteran/Token", excluded: "Terpisah" } as const

export const formatRoomDraftSummary = (propertyName: string, data: RoomWizardData) => {
  const lines = [
    `• Properti: ${propertyName}`,
    `• Nomor Kamar: ${data.roomNumber ?? "-"}`,
    `• Harga Bulanan: ${data.monthlyRent ? `Rp ${data.monthlyRent.toLocaleString("id-ID")}` : "-"}`,
  ]
  if (data.annualRent) lines.push(`• Harga Tahunan: Rp ${data.annualRent.toLocaleString("id-ID")}`)
  if (data.depositFee) lines.push(`• Uang Deposit: Rp ${data.depositFee.toLocaleString("id-ID")}`)
  if (data.dpAmount) lines.push(`• Nominal DP Booking: Rp ${data.dpAmount.toLocaleString("id-ID")}`)
  if (data.dp_max_days) lines.push(`• Maks. Pelunasan DP: ${data.dp_max_days} hari`)
  if (data.electricityStatus) lines.push(`• Listrik: ${electricityLabels[data.electricityStatus]}`)
  if (data.additionalFees) lines.push(`• Biaya Tambahan: ${data.additionalFees}`)
  const specs = [
    data.roomType,
    data.floor ? `Lantai ${data.floor}` : undefined,
    data.sizeSqm ? `${data.sizeSqm} m²` : undefined,
    data.maxOccupants ? `Maks. ${data.maxOccupants} orang` : undefined,
    data.genderCategory ? genderLabels[data.genderCategory] : undefined,
  ].filter(Boolean)
  if (specs.length) lines.push(`• Spesifikasi: ${specs.join(" · ")}`)
  if (data.bathroomType) lines.push(`• Kamar Mandi: ${bathroomLabels[data.bathroomType]}`)
  if (data.bedSize) lines.push(`• Ukuran Kasur: ${data.bedSize}`)
  if (data.bathroomFacilities?.length) lines.push(`• Fasilitas K. Mandi: ${data.bathroomFacilities.join(", ")}`)
  if (data.furnitureElectronics?.length) lines.push(`• Furnitur & Elektronik: ${data.furnitureElectronics.join(", ")}`)
  if (data.description) lines.push(`• Deskripsi: ${data.description}`)
  return lines.join("\n")
}

export const buildOptionalRoomFieldsPrompt = (propertyName: string, data: RoomWizardData, isUpdate = false) => {
  const summary = formatRoomDraftSummary(propertyName, data)
  if (isUpdate) {
    return (
      `📋 *Ringkasan Draft Kamar ${data.roomNumber ?? ""}*\n\n${summary}\n\n` +
      `Ada tambahan detail lain atau mau kirim foto kamar?\n` +
      `_Ketik *SIMPAN* jika sudah cukup, atau *BATAL* untuk membatalkan._`
    )
  }
  return (
    `✅ *Draft Kamar Dicatat*\n\n${summary}\n\n` +
    `Apakah ada data kamar tambahan yang ingin diisi? Anda bisa kirim langsung dalam 1 pesan (bebas sebagian atau semua):\n` +
    `• *Info Kamar:* Tipe kamar, Lantai, Ukuran (m²), Kapasitas, Gender (Putra/Putri/Campur)\n` +
    `• *Harga & Biaya:* Harga per tahun, Uang deposit, Nominal DP, Maks. hari pelunasan DP, Status listrik (Termasuk/Meteran/Terpisah), Biaya tambahan\n` +
    `• *Fasilitas:* Jenis kamar mandi (Dalam/Luar), Ukuran kasur, Fasilitas kamar mandi, Furnitur & elektronik (AC, lemari, Wi-Fi, dll.), Deskripsi tambahan, atau *kirim foto kamar*\n\n` +
    `_Balas detail tambahannya, kirim foto, atau ketik *SIMPAN* jika sudah cukup (ketik *BATAL* untuk membatalkan)._`
  )
}

export const finalizeAddRoomInContext = async (
  ctx: MutationCtx,
  stateId: Id<"bot_conversation_state">,
  ownerId: Id<"owners">,
  data: RoomWizardData,
  storageId?: Id<"_storage">,
) => {
  if (!data.propertyId || !data.roomNumber || !data.monthlyRent) throw new Error("Data kamar belum lengkap.")
  const roomId = await createRoomForOwnerInContext(ctx, ownerId, {
    propertyId: data.propertyId,
    roomNumber: data.roomNumber,
    monthlyRent: data.monthlyRent,
    floor: data.floor,
    roomType: data.roomType,
    sizeSqm: data.sizeSqm,
    maxOccupants: data.maxOccupants,
    genderCategory: data.genderCategory,
    bathroomType: data.bathroomType,
    bathroomFacilities: data.bathroomFacilities,
    furnitureElectronics: data.furnitureElectronics,
    bedSize: data.bedSize,
    annualRent: data.annualRent,
    depositFee: data.depositFee,
    dpAmount: data.dpAmount,
    dp_max_days: data.dp_max_days,
    electricityStatus: data.electricityStatus,
    additionalFees: data.additionalFees,
    description: data.description,
  })
  if (storageId) await attachRoomMediaForOwnerInContext(ctx, ownerId, { roomId, storageId, kind: "photo", sortOrder: 0 })
  await ctx.db.patch("bot_conversation_state", stateId, { status: "completed" })
  return { roomId, propertyId: data.propertyId, roomNumber: data.roomNumber, monthlyRent: data.monthlyRent }
}

export const finalizeAddRoom = internalMutation({
  args: {
    stateId: v.id("bot_conversation_state"),
    ownerId: v.id("owners"),
    storageId: v.optional(v.id("_storage")),
  },
  returns: v.object({
    roomId: v.id("rooms"),
    propertyId: v.id("properties"),
    roomNumber: v.string(),
    monthlyRent: v.number(),
  }),
  handler: async (ctx, args) => {
    const state = await ctx.db.get("bot_conversation_state", args.stateId)
    if (!state || state.status !== "active") throw new Error("Sesi tambah kamar sudah berakhir.")
    return await finalizeAddRoomInContext(ctx, args.stateId, args.ownerId, state.collectedData, args.storageId)
  },
})
