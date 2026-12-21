"use node"

import { internalAction } from "../_generated/server"
import { v } from "convex/values"
import { env } from "../_generated/server"
import { internal } from "../_generated/api"
import { sendTelegramText } from "./telegram"
import { sendWhatsAppImage, sendWhatsAppText } from "./whatsapp"
import type { TelegramReplyMarkup } from "./telegram"
import { resolveTenantReplyRoute } from "../lib/applicationReply"
import { classifyAndDraftOwnerReply, extractRoomFieldsFromText, personalizeQueryOutput } from "./aiAssistant"
import { buildHelpMessage, buildInteractiveCapabilitiesMessage, buildUnknownCommandMessage } from "./help"

const botEnv = env as typeof env & Record<string, string | undefined>
const markdownToTelegramHtml = (text: string) => text
  .replace(/\*([^*\n]+)\*/g, "<b>$1</b>")
  .replace(/_([^_\n]+)_/g, "<i>$1</i>")
  .replace(/`([^`\n]+)`/g, "<code>$1</code>")

const escapeTelegramHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

export const sendResponse = internalAction({
  args: {
    channel: v.union(v.literal("telegram"), v.literal("whatsapp")),
    chatId: v.string(),
    ownerId: v.id("owners"),
    query: v.union(v.literal("status"), v.literal("unpaid"), v.literal("vacant")),
    status: v.optional(v.literal("query")),
    userText: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const rawMessage = await ctx.runQuery(internal.bots.queries.getResponse, {
      ownerId: args.ownerId,
      query: args.query,
      channel: args.channel,
      now: Date.now(),
    })
    const message = await personalizeQueryOutput(
      botEnv.GEMINI_API_KEY,
      args.query,
      rawMessage,
      args.channel,
      args.userText
    )
    if (args.channel === "telegram") {
      const token = botEnv.TELEGRAM_BOT_TOKEN
      if (!token) throw new Error("TELEGRAM_BOT_TOKEN belum dikonfigurasi.")
      await sendTelegramText(token, args.chatId, message, { parseMode: "HTML" })
    } else {
      const accessToken = botEnv.WHATSAPP_ACCESS_TOKEN
      const phoneNumberId = botEnv.WHATSAPP_PHONE_NUMBER_ID
      if (!accessToken || !phoneNumberId) throw new Error("Kredensial WhatsApp belum dikonfigurasi.")
      await sendWhatsAppText(accessToken, phoneNumberId, args.chatId, message)
    }
    return null
  },
})

export const handleNaturalOwnerChat = internalAction({
  args: {
    channel: v.union(v.literal("telegram"), v.literal("whatsapp")),
    chatId: v.string(),
    ownerId: v.id("owners"),
    text: v.string(),
  },
  handler: async (ctx, args) => {
    const classified = await classifyAndDraftOwnerReply(botEnv.GEMINI_API_KEY, args.text)
    let finalMessage: string

    if (classified.intent === "status" || classified.intent === "unpaid" || classified.intent === "vacant") {
      const dbMessage = await ctx.runQuery(internal.bots.queries.getResponse, {
        ownerId: args.ownerId,
        query: classified.intent,
        channel: args.channel,
        now: Date.now(),
      })
      const intro = classified.conversationalIntro
        ? args.channel === "telegram"
          ? `${escapeTelegramHtml(classified.conversationalIntro)}\n\n`
          : `${classified.conversationalIntro}\n\n`
        : ""
      finalMessage = `${intro}${dbMessage}`
    } else if (classified.intent === "report") {
      const reportResult = await ctx.runMutation(internal.bots.processor.requestMonthlyReport, {
        ownerId: args.ownerId,
        channel: args.channel,
      })
      const reportBody =
        args.channel === "telegram" ? markdownToTelegramHtml(reportResult.text) : reportResult.text
      const intro = classified.conversationalIntro
        ? args.channel === "telegram"
          ? `${escapeTelegramHtml(classified.conversationalIntro)}\n\n`
          : `${classified.conversationalIntro}\n\n`
        : ""
      finalMessage = `${intro}${reportBody}`
    } else if (classified.intent === "add_room") {
      const extracted = await extractRoomFieldsFromText(botEnv.GEMINI_API_KEY, args.text)
      const draftResult = await ctx.runMutation(internal.bots.processor.startOrUpdateSmartRoomDraft, {
        ownerId: args.ownerId,
        channel: args.channel,
        chatId: args.chatId,
        extracted,
      })
      finalMessage = args.channel === "telegram" ? markdownToTelegramHtml(draftResult.text) : draftResult.text
    } else if (classified.intent === "capabilities") {
      const capabilitiesMsg = buildInteractiveCapabilitiesMessage(args.channel)
      const intro = classified.conversationalIntro
        ? args.channel === "telegram"
          ? `${escapeTelegramHtml(classified.conversationalIntro)}\n\n`
          : `${classified.conversationalIntro}\n\n`
        : ""
      finalMessage = `${intro}${capabilitiesMsg}`
    } else if (classified.intent === "help") {
      const helpMsg = buildHelpMessage(args.channel)
      const intro = classified.conversationalIntro
        ? args.channel === "telegram"
          ? `${escapeTelegramHtml(classified.conversationalIntro)}\n\n`
          : `${classified.conversationalIntro}\n\n`
        : ""
      finalMessage = `${intro}${helpMsg}`
    } else if (classified.intent === "chat") {
      finalMessage = args.channel === "telegram" ? markdownToTelegramHtml(classified.directReply) : classified.directReply
    } else {
      finalMessage = buildUnknownCommandMessage(args.channel)
    }

    if (args.channel === "telegram") {
      const token = botEnv.TELEGRAM_BOT_TOKEN
      if (!token) throw new Error("TELEGRAM_BOT_TOKEN belum dikonfigurasi.")
      await sendTelegramText(token, args.chatId, finalMessage, { parseMode: "HTML" })
    } else {
      const accessToken = botEnv.WHATSAPP_ACCESS_TOKEN
      const phoneNumberId = botEnv.WHATSAPP_PHONE_NUMBER_ID
      if (!accessToken || !phoneNumberId) throw new Error("Kredensial WhatsApp belum dikonfigurasi.")
      await sendWhatsAppText(accessToken, phoneNumberId, args.chatId, finalMessage)
    }
    return null
  },
})

export const handleRoomDetailsChat = internalAction({
  args: {
    channel: v.union(v.literal("telegram"), v.literal("whatsapp")),
    chatId: v.string(),
    ownerId: v.id("owners"),
    stateId: v.id("bot_conversation_state"),
    text: v.string(),
  },
  handler: async (ctx, args) => {
    const extracted = await extractRoomFieldsFromText(botEnv.GEMINI_API_KEY, args.text)
    const mergeResult = await ctx.runMutation(internal.bots.processor.mergeRoomDraftDetails, {
      stateId: args.stateId,
      ownerId: args.ownerId,
      extracted,
    })
    const finalMessage = args.channel === "telegram" ? markdownToTelegramHtml(mergeResult.text) : mergeResult.text
    if (args.channel === "telegram") {
      const token = botEnv.TELEGRAM_BOT_TOKEN
      if (!token) throw new Error("TELEGRAM_BOT_TOKEN belum dikonfigurasi.")
      await sendTelegramText(token, args.chatId, finalMessage, { parseMode: "HTML" })
    } else {
      const accessToken = botEnv.WHATSAPP_ACCESS_TOKEN
      const phoneNumberId = botEnv.WHATSAPP_PHONE_NUMBER_ID
      if (!accessToken || !phoneNumberId) throw new Error("Kredensial WhatsApp belum dikonfigurasi.")
      await sendWhatsAppText(accessToken, phoneNumberId, args.chatId, finalMessage)
    }
    return null
  },
})

export const sendTextResponse = internalAction({
  args: {
    channel: v.union(v.literal("telegram"), v.literal("whatsapp")),
    chatId: v.string(),
    text: v.string(),
    replyMarkup: v.optional(v.union(
      v.object({ inline_keyboard: v.array(v.array(v.object({ text: v.string(), callback_data: v.string() }))) }),
      v.object({
        keyboard: v.array(v.array(v.object({
          text: v.string(),
          request_location: v.optional(v.boolean()),
          request_contact: v.optional(v.boolean()),
        }))),
        resize_keyboard: v.optional(v.boolean()),
        one_time_keyboard: v.optional(v.boolean()),
      }),
      v.object({
        remove_keyboard: v.boolean(),
      })
    )),
  },
  handler: async (_ctx, args) => {
    if (args.channel === "telegram") {
      if (!botEnv.TELEGRAM_BOT_TOKEN) throw new Error("TELEGRAM_BOT_TOKEN belum dikonfigurasi.")
      await sendTelegramText(botEnv.TELEGRAM_BOT_TOKEN, args.chatId, markdownToTelegramHtml(args.text), { parseMode: "HTML", replyMarkup: args.replyMarkup as TelegramReplyMarkup | undefined })
    } else {
      if (!botEnv.WHATSAPP_ACCESS_TOKEN || !botEnv.WHATSAPP_PHONE_NUMBER_ID) throw new Error("Kredensial WhatsApp belum dikonfigurasi.")
      await sendWhatsAppText(botEnv.WHATSAPP_ACCESS_TOKEN, botEnv.WHATSAPP_PHONE_NUMBER_ID, args.chatId, args.text)
    }
    return null
  },
})

export const sendImageResponse = internalAction({
  args: {
    channel: v.union(v.literal("telegram"), v.literal("whatsapp")),
    chatId: v.string(),
    text: v.string(),
    imageUrl: v.optional(v.string()),
  },
  handler: async (_ctx, args) => {
    if (args.channel === "whatsapp") {
      if (!botEnv.WHATSAPP_ACCESS_TOKEN || !botEnv.WHATSAPP_PHONE_NUMBER_ID) return null
      if (args.imageUrl) {
        try {
          await sendWhatsAppImage(
            botEnv.WHATSAPP_ACCESS_TOKEN,
            botEnv.WHATSAPP_PHONE_NUMBER_ID,
            args.chatId,
            args.imageUrl,
            args.text
          )
          return null
        } catch (e) {
          console.warn("sendWhatsAppImage failed, fallback to sendWhatsAppText:", e)
        }
      }
      await sendWhatsAppText(
        botEnv.WHATSAPP_ACCESS_TOKEN,
        botEnv.WHATSAPP_PHONE_NUMBER_ID,
        args.chatId,
        args.text
      )
    }
    return null
  },
})

export const sendApplicationOwnerNotice = internalAction({
    args: { ownerId: v.id("owners"), text: v.string(), applicationId: v.id("rentalApplications"), kind: v.union(v.literal("owner_new_application"), v.literal("owner_application_reminder")), params: v.record(v.string(), v.string()) },
  handler: async (ctx, args) => {
    const links = await ctx.runQuery(internal.notifications.getOwnerBotLinks, { ownerId: args.ownerId })
    for (const link of links) {
      try {
        if (link.channel === "telegram" && botEnv.TELEGRAM_BOT_TOKEN) await sendTelegramText(botEnv.TELEGRAM_BOT_TOKEN, link.chatId, args.text, { parseMode: "HTML" })
        if (link.channel === "whatsapp") await ctx.runAction(internal.whatsappDelivery.sendWhatsAppNotification, { toPhoneE164: link.chatId, kind: args.kind, params: args.params, fallbackText: args.text, idempotencyKey: `application:${args.applicationId}:${args.kind}` })
      } catch { console.error("Gagal mengirim notifikasi pengajuan ke pemilik") }
    }
    return null
  },
})

export const sendApplicationTenantNotice = internalAction({
  args: {
    application: v.object({ channel: v.union(v.literal("telegram"), v.literal("whatsapp")), replyChatId: v.optional(v.string()), applicantPhoneE164: v.optional(v.string()), anonymizedAt: v.optional(v.number()) }),
    applicationId: v.id("rentalApplications"),
    text: v.string(),
    kind: v.optional(v.union(v.literal("tenant_application_accepted"), v.literal("tenant_application_update"), v.literal("tenant_hold_reminder"))),
    params: v.optional(v.record(v.string(), v.string())),
    idempotencyKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const route = resolveTenantReplyRoute(args.application)
    if (!route) return { delivered: false, skipped: true }
    const code = args.text.match(/pengajuan\s+([A-Z0-9-]+)/i)?.[1] ?? "pengajuan"
    const notificationKind = args.kind ?? (args.text.includes("Pengingat") ? "tenant_hold_reminder" : args.text.includes("diterima") ? "tenant_application_accepted" : "tenant_application_update")
    const notificationParams = args.params ?? (notificationKind === "tenant_application_accepted" ? { kode: code, batasWaktu: args.text.match(/sampai\s+(.+?)\s+WIB/i)?.[1] ?? "batas waktu hold" } : notificationKind === "tenant_hold_reminder" ? { kode: code, batasWaktu: args.text.match(/pada\s+(.+?)\s+WIB/i)?.[1] ?? "batas waktu hold" } : { kode: code })
    try {
      if (route.channel === "telegram") {
        if (!botEnv.TELEGRAM_BOT_TOKEN) throw new Error("TELEGRAM_BOT_TOKEN belum dikonfigurasi.")
        await sendTelegramText(botEnv.TELEGRAM_BOT_TOKEN, route.address, markdownToTelegramHtml(args.text), { parseMode: "HTML" })
      } else {
        const result = await ctx.runAction(internal.whatsappDelivery.sendWhatsAppNotification, { toPhoneE164: route.address, kind: notificationKind, params: notificationParams, fallbackText: args.text, idempotencyKey: args.idempotencyKey ?? `application:${args.applicationId}:${notificationKind}` })
        if (!result.ok) throw new Error(result.errorCode ?? "Pengiriman gagal.")
      }
      return { delivered: true, skipped: false }
    } catch (error) {
      console.error("Gagal mengirim notifikasi status pengajuan")
      return { delivered: false, skipped: false }
    }
  },
})
