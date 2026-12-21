import { httpAction, env } from "./_generated/server"
import { httpRouter } from "convex/server"
import { internal } from "./_generated/api"
import { normalizeTelegramUpdate, normalizeWhatsAppEvent, normalizeWhatsAppStatuses, verifyTelegramSecret, verifyWhatsAppChallenge, verifyWhatsAppSignature } from "./bots/webhooks"
import { answerTelegramCallback } from "./bots/telegram"
import { auth } from "./auth"
import { serve as serveSensitiveFile } from "./sensitiveFiles"
import { mapWhatsAppError } from "./lib/whatsappNotification"

const http = httpRouter()
auth.addHttpRoutes(http)
http.route({ path: "/sensitive-file", method: "GET", handler: serveSensitiveFile })
const asRecord = (value: unknown): Record<string, unknown> | null => typeof value === "object" && value !== null ? value as Record<string, unknown> : null
const botEnv = env as typeof env & Record<string, string | undefined>

http.route({
  path: "/telegram/webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    if (!verifyTelegramSecret(botEnv.TELEGRAM_WEBHOOK_SECRET, request.headers.get("x-telegram-bot-api-secret-token") ?? undefined)) return new Response("Unauthorized", { status: 401 })
    const body = asRecord(await request.json())
    const event = body ? normalizeTelegramUpdate(body) : null
    if (!event) return new Response("Ignored", { status: 200 })
    const result = await ctx.runMutation(internal.bots.processor.processEvent, event)
    if (event.callbackQueryId && botEnv.TELEGRAM_BOT_TOKEN) {
      const callbackText = result.status === "invalid" ? "Pembayaran tidak ditemukan atau sudah diproses." : "Perintah diterima."
      try {
        await answerTelegramCallback(botEnv.TELEGRAM_BOT_TOKEN, event.callbackQueryId, callbackText)
      } catch {
        console.error("Failed to answer telegram callback")
      }
    }
    if (result.status === "query") await ctx.runAction(internal.bots.queryDelivery.sendResponse, { channel: result.channel, chatId: result.chatId, ownerId: result.ownerId, query: result.query, userText: result.userText })
    if (result.status === "natural_chat") await ctx.runAction(internal.bots.queryDelivery.handleNaturalOwnerChat, { channel: result.channel, chatId: result.chatId, ownerId: result.ownerId, text: result.text })
    if (result.status === "room_details_chat") await ctx.runAction(internal.bots.queryDelivery.handleRoomDetailsChat, { channel: result.channel, chatId: result.chatId, ownerId: result.ownerId, stateId: result.stateId, text: result.text })
    if (result.status === "response") await ctx.runAction(internal.bots.queryDelivery.sendTextResponse, { channel: result.channel, chatId: result.chatId, text: result.text, replyMarkup: result.replyMarkup })
    if (result.status === "search") { const found = result.kind === "cari" ? await ctx.runAction(internal.kosSearchActions.handleCariCommand, { channel: result.channel, senderKey: result.senderKey, text: result.text, location: result.location }) : result.kind === "detail" ? await ctx.runAction(internal.kosSearchActions.handleDetailCommand, { channel: result.channel, senderKey: result.senderKey, arg: result.arg ?? "" }) : await ctx.runAction(internal.kosSearchActions.handleKosDeepLink, { channel: result.channel, senderKey: result.senderKey, slug: result.arg ?? "" }); await ctx.runAction(internal.bots.queryDelivery.sendTextResponse, { channel: result.channel, chatId: result.chatId, text: found.text }) }
    if (result.status === "tenant_payment_receipt") await ctx.runAction(internal.bots.queryDelivery.sendImageResponse, { channel: result.channel, chatId: result.chatId, text: result.text, imageUrl: result.imageUrl })
    if (result.status === "photo") await ctx.scheduler.runAfter(0, internal.bots.delivery.receiveSubscriptionProof, { channel: result.channel, chatId: result.chatId, ownerId: result.ownerId, sessionId: result.sessionId, photoFileId: result.photoFileId, photoMediaId: result.photoMediaId })
    if (result.status === "room_photo") await ctx.scheduler.runAfter(0, internal.bots.delivery.receiveRoomPhoto, { channel: result.channel, chatId: result.chatId, ownerId: result.ownerId, stateId: result.stateId, photoFileId: result.photoFileId, photoMediaId: result.photoMediaId })
    return new Response("OK", { status: 200 })
  }),
})

http.route({
  path: "/whatsapp/webhook",
  method: "GET",
  handler: httpAction(async (_ctx, request) => {
    const url = new URL(request.url)
    const challenge = verifyWhatsAppChallenge(url.searchParams.get("hub.mode"), url.searchParams.get("hub.verify_token"), url.searchParams.get("hub.challenge"), botEnv.WHATSAPP_VERIFY_TOKEN)
    return challenge ? new Response(challenge, { status: 200 }) : new Response("Forbidden", { status: 403 })
  }),
})

http.route({
  path: "/whatsapp/webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text()
    if (!await verifyWhatsAppSignature(rawBody, request.headers.get("x-hub-signature-256") ?? undefined, botEnv.META_APP_SECRET)) {
      console.warn("⚠️ [WhatsApp Webhook] Signature verification GAGAL! Periksa META_APP_SECRET.")
      return new Response("Unauthorized", { status: 401 })
    }
    let parsed: unknown
    try { parsed = JSON.parse(rawBody) } catch { 
      console.error("❌ [WhatsApp Webhook] Gagal parse JSON body.")
      return new Response("Bad Request", { status: 400 }) 
    }
    const event = normalizeWhatsAppEvent(asRecord(parsed) ?? {})
    for (const status of normalizeWhatsAppStatuses(asRecord(parsed) ?? {})) await ctx.runMutation(internal.whatsappState.recordStatus, { externalMessageId: status.externalMessageId, ok: status.ok, ...(status.providerCode ? { errorCode: mapWhatsAppError(undefined, status.providerCode) } : {}) })
    if (!event) {
      return new Response("Ignored", { status: 200 })
    }
    if (event.senderPhone) await ctx.runMutation(internal.whatsappState.recordInbound, { phone: event.senderPhone, at: Date.now() })
    const result = await ctx.runMutation(internal.bots.processor.processEvent, event)
    if (result.status === "query") await ctx.runAction(internal.bots.queryDelivery.sendResponse, { channel: result.channel, chatId: result.chatId, ownerId: result.ownerId, query: result.query, userText: result.userText })
    if (result.status === "natural_chat") await ctx.runAction(internal.bots.queryDelivery.handleNaturalOwnerChat, { channel: result.channel, chatId: result.chatId, ownerId: result.ownerId, text: result.text })
    if (result.status === "room_details_chat") await ctx.runAction(internal.bots.queryDelivery.handleRoomDetailsChat, { channel: result.channel, chatId: result.chatId, ownerId: result.ownerId, stateId: result.stateId, text: result.text })
    if (result.status === "response") await ctx.runAction(internal.bots.queryDelivery.sendTextResponse, { channel: result.channel, chatId: result.chatId, text: result.text, replyMarkup: result.replyMarkup })
    if (result.status === "search") { const found = result.kind === "cari" ? await ctx.runAction(internal.kosSearchActions.handleCariCommand, { channel: result.channel, senderKey: result.senderKey, text: result.text, location: result.location }) : result.kind === "detail" ? await ctx.runAction(internal.kosSearchActions.handleDetailCommand, { channel: result.channel, senderKey: result.senderKey, arg: result.arg ?? "" }) : await ctx.runAction(internal.kosSearchActions.handleKosDeepLink, { channel: result.channel, senderKey: result.senderKey, slug: result.arg ?? "" }); await ctx.runAction(internal.bots.queryDelivery.sendTextResponse, { channel: result.channel, chatId: result.chatId, text: found.text }) }
    if (result.status === "tenant_payment_receipt") await ctx.runAction(internal.bots.queryDelivery.sendImageResponse, { channel: result.channel, chatId: result.chatId, text: result.text, imageUrl: result.imageUrl })
    if (result.status === "photo") await ctx.scheduler.runAfter(0, internal.bots.delivery.receiveSubscriptionProof, { channel: result.channel, chatId: result.chatId, ownerId: result.ownerId, sessionId: result.sessionId, photoFileId: result.photoFileId, photoMediaId: result.photoMediaId })
    if (result.status === "room_photo") await ctx.scheduler.runAfter(0, internal.bots.delivery.receiveRoomPhoto, { channel: result.channel, chatId: result.chatId, ownerId: result.ownerId, stateId: result.stateId, photoFileId: result.photoFileId, photoMediaId: result.photoMediaId })
    return new Response("OK", { status: 200 })
  }),
})

export default http
