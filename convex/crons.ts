import { cronJobs } from "convex/server"
import { v } from "convex/values"
import { internal } from "./_generated/api"
import { internalMutation } from "./_generated/server"
import { ensureChargesForPeriod } from "./rentCharges"
import { normalizeIndonesianPhone } from "./lib/tenantIdentity"
import { dueDateForPeriod, jakartaDateKey, jakartaDayDistance, periodOf } from "../lib/rent-date"

const formatRoomLabel = (roomNumber: string) => {
  const cleaned = roomNumber.trim()
  return /^kamar\b/i.test(cleaned) ? cleaned : `Kamar ${cleaned}`
}

export const runDailyReminders = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now()
    const todayDate = jakartaDateKey(now)
    await ensureChargesForPeriod(ctx, now)

    // Only active, BULANAN tenants get monthly reminder — skip tahunan
    const tenants = await ctx.db.query("tenants").withIndex("by_status_and_due_day", (q) => q.eq("status", "active")).take(500)
    let logged = 0

    for (const tenant of tenants) {
      // Skip tahunan tenants — they have a separate reminder (not implemented yet per spec)
      if (tenant.payment_type === "tahunan") continue

      const room = await ctx.db.get("rooms", tenant.roomId)
      const property = await ctx.db.get("properties", tenant.propertyId)
      if (!property || !room) continue

      const period = periodOf(now)
      const charge = await ctx.db.query("rent_charges").withIndex("by_tenant_and_period", (q) => q.eq("tenantId", tenant._id).eq("period", period)).unique()
      if (charge?.status === "paid") continue

      const dueTimestamp = dueDateForPeriod(period, tenant.dueDay)
      const due = new Date(dueTimestamp)
      const diffDays = jakartaDayDistance(now, dueTimestamp)

      const roomLabel = formatRoomLabel(room.roomNumber)
      let type: "reminder_due" | "reminder_today" | "reminder_overdue" | null = null
      let messageText = ""

      if (diffDays === 3 || diffDays === 7) {
        type = "reminder_due"
        messageText = `🔔 Pengingat Sewa (H-${diffDays})\n${property.name} · ${roomLabel}\nPenyewa: ${tenant.name}\nJatuh tempo sewa ${period}: ${due.toLocaleDateString("id-ID")}\nNominal: Rp ${room.monthlyRent.toLocaleString("id-ID")}`
      } else if (diffDays === 0) {
        type = "reminder_today"
        messageText = `⏰ Tagihan Sewa Jatuh Tempo Hari Ini\n${property.name} · ${roomLabel}\nPenyewa: ${tenant.name}\nTagihan sewa periode ${period} jatuh tempo hari ini (${due.toLocaleDateString("id-ID")}).\nNominal: Rp ${room.monthlyRent.toLocaleString("id-ID")}`
      } else if (diffDays < 0) {
        type = "reminder_overdue"
        messageText = `⚠️ Peringatan Sewa Menunggak (Overdue ${Math.abs(diffDays)} Hari)\n${property.name} · ${roomLabel}\nPenyewa: ${tenant.name}\nJatuh tempo tanggal ${due.toLocaleDateString("id-ID")} belum dibayar.\nNominal: Rp ${room.monthlyRent.toLocaleString("id-ID")}`
      }

      if (!type) continue

      const existing = (await ctx.db.query("notification_log").withIndex("by_tenant_and_type_and_date", (q) => q.eq("tenantId", tenant._id)).take(100)).find((item) => item.type === type && item.occurredOn === todayDate)
      if (existing) continue

      await ctx.db.insert("notification_log", { ownerId: property.ownerId, propertyId: property._id, tenantId: tenant._id, type, occurredOn: todayDate, channel: "telegram", status: "logged", payload: JSON.stringify({ tenantName: tenant.name, dueDay: tenant.dueDay, period }) })
      await ctx.scheduler.runAfter(0, internal.bots.delivery.sendReminderNotice, { ownerId: property.ownerId, text: messageText })

      // Send WhatsApp reminder template to opt-in tenants (H-7, H-3, H-0 -> pengingat_sewa; overdue -> pengingat_tunggakan)
      if (tenant.tenantConfirmedAt) {
        const tenantPhone = tenant.tenantPhoneNormalized ?? normalizeIndonesianPhone(tenant.phone)
        if (tenantPhone) {
          const nominal = `Rp ${room.monthlyRent.toLocaleString("id-ID")}`
          const jatuhTempo = new Intl.DateTimeFormat("id-ID", {
            timeZone: "Asia/Jakarta",
            day: "numeric",
            month: "long",
            year: "numeric",
          }).format(due)
          const isOverdue = type === "reminder_overdue"
          const tenantText = isOverdue
            ? `Halo ${tenant.name}, tagihan sewa ${property.name} (Kamar ${room.roomNumber}) sebesar ${nominal} telah melewati jatuh tempo pada ${jatuhTempo}. Mohon segera melakukan pembayaran dan kirimkan bukti transfer. Abaikan jika sudah membayar.`
            : `Halo ${tenant.name}, ini pengingat dari ${property.name}.\n\nSewa Kamar ${room.roomNumber} sebesar ${nominal} akan jatuh tempo pada ${jatuhTempo}.\n\nMohon lakukan pembayaran sebelum tanggal tersebut. Setelah membayar, balas pesan ini dengan foto bukti transfer. Terima kasih 🙏\nAbaikan pesan ini jika sudah membayar`
          await ctx.scheduler.runAfter(0, internal.whatsappDelivery.sendWhatsAppNotification, {
            toPhoneE164: tenantPhone,
            kind: isOverdue ? "tenant_rent_overdue" : "tenant_rent_reminder",
            params: {
              nama: tenant.name,
              kos: property.name,
              kamar: room.roomNumber,
              nominal,
              jatuhTempo,
            },
            fallbackText: tenantText,
            idempotencyKey: `rent_reminder:${tenant._id}:${period}:${type}:${todayDate}`,
          })
        }
      }
      logged += 1
    }
    return { logged }
  },
})

export const processSubscriptionPeriods = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now()
    const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000
    const subscriptions = await ctx.db.query("subscriptions").withIndex("by_status", (q) => q.eq("status", "active")).take(100)
    let markedPastDue = 0
    let downgraded = 0

    for (const subscription of subscriptions) {
      if (!subscription.currentPeriodEnd || subscription.currentPeriodEnd >= now) continue

      // ── Phase 1: Mark past_due on the day it expires ──────────────────────
      await ctx.db.patch("subscriptions", subscription._id, { status: "past_due" })
      const occurredOn = jakartaDateKey(subscription.currentPeriodEnd)
      const alreadyNotified = (await ctx.db.query("notification_log").withIndex("by_owner_and_type", (q) => q.eq("ownerId", subscription.ownerId)).take(100)).some((item) => item.type === "subscription_past_due" && item.occurredOn === occurredOn)
      if (!alreadyNotified) {
        await ctx.db.insert("notification_log", { ownerId: subscription.ownerId, type: "subscription_past_due", channel: "log_only", occurredOn, status: "logged", payload: JSON.stringify({ subscriptionId: subscription._id }) })
        const pastDueText = `⚠️ Langganan ${subscription.tier.charAt(0).toUpperCase() + subscription.tier.slice(1)} Anda telah melewati masa aktif.\n\nJika tidak diperbarui dalam 3 hari, akses akan otomatis diturunkan ke tier Free dan properti melebihi batas akan dikunci.\n\nSegera perbarui langganan di: /dashboard/billing`
        await ctx.scheduler.runAfter(0, internal.bots.delivery.sendReminderNotice, { ownerId: subscription.ownerId, text: pastDueText })
        markedPastDue++
      }
    }

    // ── Phase 2: Downgrade after 3 days of past_due ────────────────────────
    const pastDueSubscriptions = await ctx.db.query("subscriptions").withIndex("by_status", (q) => q.eq("status", "past_due")).take(100)
    for (const subscription of pastDueSubscriptions) {
      if (!subscription.currentPeriodEnd) continue
      const daysPastDue = now - subscription.currentPeriodEnd
      if (daysPastDue < THREE_DAYS_MS) continue

      const todayDate = jakartaDateKey(now)
      const alreadyDowngraded = (await ctx.db.query("notification_log").withIndex("by_owner_and_type", (q) => q.eq("ownerId", subscription.ownerId)).take(100)).some((item) => item.type === "subscription_downgraded" && item.occurredOn === todayDate)
      if (alreadyDowngraded) continue

      // Downgrade to free
      await ctx.db.patch("subscriptions", subscription._id, { status: "canceled", tier: "free", billingCycle: "none", priceAmount: 0, currentPeriodEnd: undefined })

      // Lock excess properties
      await ctx.scheduler.runAfter(0, internal.subscriptions.enforcePropertyTierLock, { ownerId: subscription.ownerId, newTier: "free" })

      // Log and notify
      await ctx.db.insert("notification_log", { ownerId: subscription.ownerId, type: "subscription_downgraded", channel: "telegram", occurredOn: todayDate, status: "logged", payload: JSON.stringify({ previousTier: subscription.tier }) })
      const downgradeText = `🔒 Langganan Anda telah diturunkan ke tier Free karena belum ada pembayaran selama 3 hari.\n\nProperti melebihi batas tier Free (maks. 1) telah dikunci dan tidak dapat diakses penyewa baru.\n\nUpgrade kembali kapan saja di: /dashboard/billing`
      await ctx.scheduler.runAfter(0, internal.bots.delivery.sendReminderNotice, { ownerId: subscription.ownerId, text: downgradeText })
      downgraded++
    }

    return { markedPastDue, downgraded }
  },
})


export const simulateReminder = internalMutation({
  args: {
    ownerId: v.id("owners"),
    tenantId: v.optional(v.id("tenants")),
    scenario: v.union(v.literal("due_soon"), v.literal("due_today"), v.literal("overdue")),
  },
  handler: async (ctx, args) => {
    const owner = await ctx.db.get("owners", args.ownerId)
    if (!owner) throw new Error("Tidak ditemukan akun owner di database.")

    let tenant = args.tenantId ? await ctx.db.get("tenants", args.tenantId) : null
    if (!tenant) {
      const properties = await ctx.db.query("properties").withIndex("by_owner", (q) => q.eq("ownerId", owner._id)).take(10)
      for (const p of properties) {
        const found = (await ctx.db.query("tenants").withIndex("by_property", (q) => q.eq("propertyId", p._id)).take(10)).find((t) => t.status === "active")
        if (found) { tenant = found; break }
      }
    }
    if (!tenant) throw new Error("Tidak ada tenant aktif untuk disimulasikan.")

    const room = await ctx.db.get("rooms", tenant.roomId)
    const property = await ctx.db.get("properties", tenant.propertyId)
    if (!property || !room || property.ownerId !== owner._id || tenant.propertyId !== property._id) throw new Error("Data properti atau kamar tenant tidak lengkap.")

    const period = periodOf(Date.now())

    let text = ""
    let type: "reminder_due" | "reminder_today" | "reminder_overdue" = "reminder_due"

    if (args.scenario === "due_soon") {
      type = "reminder_due"
      text = `[SIMULASI] 🔔 Pengingat Sewa (H-3)\n${property.name} · Kamar ${room.roomNumber}\nPenyewa: ${tenant.name}\nSewa periode ${period} akan jatuh tempo 3 hari lagi (Tgl ${tenant.dueDay}).\nNominal: Rp ${room.monthlyRent.toLocaleString("id-ID")}`
    } else if (args.scenario === "due_today") {
      type = "reminder_today"
      text = `[SIMULASI] ⏰ Tagihan Sewa Jatuh Tempo Hari Ini\n${property.name} · Kamar ${room.roomNumber}\nPenyewa: ${tenant.name}\nTagihan sewa periode ${period} jatuh tempo hari ini.\nStatus: Menunggu Pembayaran\nNominal: Rp ${room.monthlyRent.toLocaleString("id-ID")}`
    } else {
      type = "reminder_overdue"
      text = `[SIMULASI] ⚠️ Peringatan Sewa Menunggak (Overdue 2 Hari)\n${property.name} · Kamar ${room.roomNumber}\nPenyewa: ${tenant.name}\nJatuh tempo sewa tgl 30 September belum dibayar (Terlambat 2 hari).\nStatus: Menunggak\nNominal: Rp ${room.monthlyRent.toLocaleString("id-ID")}`
    }

    await ctx.db.insert("notification_log", {
      ownerId: owner._id,
      propertyId: property._id,
      tenantId: tenant._id,
      type,
      occurredOn: jakartaDateKey(Date.now()),
      channel: "telegram",
      status: "logged",
      payload: JSON.stringify({ scenario: args.scenario, tenantName: tenant.name }),
    })

    await ctx.scheduler.runAfter(0, internal.bots.delivery.sendReminderNotice, { ownerId: owner._id, text })
    return { success: true, scenario: args.scenario, tenant: tenant.name, property: property.name, room: room.roomNumber }
  },
})

const crons = cronJobs()
crons.interval("daily payment reminders", { hours: 24 }, internal.crons.runDailyReminders, {})
crons.interval("daily subscription periods", { hours: 24 }, internal.crons.processSubscriptionPeriods, {})
crons.interval("expire locked DP bookings", { hours: 24 }, internal.bookings.expireLocked, {})
crons.interval("process settlement deadlines", { hours: 24 }, internal.bookings.processSettlementDeadlines, {})
crons.interval("process tenant lifecycle", { hours: 24 }, internal.tenants.processLifecycle, {})
crons.cron("daily review invitations", "0 2 * * *", internal.reviews.scheduleActiveReviewInvitations, {})
crons.interval("delete expired identity files", { hours: 24 }, internal.verifications.deleteExpiredIdentityFiles, {})
crons.interval("cleanup tenant identity data", { hours: 24 }, internal.tenantIdentity.cleanupTenantIdentityData, {})
crons.interval("refresh owner public stats", { hours: 24 }, internal.ownerPublicStats.recomputeAll, {})
crons.interval("maintain tenant rapor disputes", { hours: 24 }, internal.tenantRapor.runDailyRaporMaintenance, {})
crons.interval("cleanup tenant search contexts", { hours: 24 }, internal.kosSearch.cleanupBotSearchData, {})
crons.interval("cleanup WhatsApp windows", { hours: 24 }, internal.whatsappState.cleanupWindows, {})
crons.interval("process rental applications", { hours: 1 }, internal.applications.processApplicationLifecycle, {})
crons.interval("rental application owner reminders", { hours: 1 }, internal.applications.sendOwnerApplicationReminders, {})
crons.monthly("monthly PDF reports", { day: 3, hourUTC: 1, minuteUTC: 0 }, internal.monthlyReports.scheduleForEligibleOwners, {})
export default crons
