import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { applyTranslations, ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { MedusaContainer } from "@medusajs/framework/types"
import { randomUUID } from "crypto"
import { getRestockVariants, RestockVariant } from "../lib/restock-availability"
import { productPagePath } from "../lib/email"
import type { BackInStockEmailProps } from "../lib/email-props"
import { getConfiguredStorefrontUrl } from "../lib/storefront-url"
import { ResendError } from "../modules/resend/client"
import ResendNotificationProviderService from "../modules/resend/service"
import { RESTOCK_MODULE } from "../modules/restock"
import RestockModuleService, { RestockTarget } from "../modules/restock/service"
import { toShopLocale } from "../lib/locales"

const BATCH_SIZE = 50
// Resend retains idempotency keys for 24 hours. Hold uncertain sends before that window expires.
const IDEMPOTENCY_SAFE_WINDOW_MS = 23 * 60 * 60 * 1000

function readConfig() {
  const { RESEND_API_KEY, RESEND_FROM_EMAIL, SUPPORT_EMAIL } = process.env
  const storefrontUrl = getConfiguredStorefrontUrl()
  if (!RESEND_API_KEY || !RESEND_FROM_EMAIL || !storefrontUrl) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Restock job requires RESEND_API_KEY, RESEND_FROM_EMAIL and STOREFRONT_URL (or STORE_CORS)")
  }
  const origin = new URL(storefrontUrl)
  if (!["https:", "http:"].includes(origin.protocol) || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "STOREFRONT_URL must be an HTTP(S) origin")
  }
  return { apiKey: RESEND_API_KEY, from: RESEND_FROM_EMAIL, replyTo: SUPPORT_EMAIL || undefined, origin }
}

const targetKey = (target: RestockTarget) => `${target.sales_channel_id}\n${target.variant_id}`

/** Returns the waiting variants that are purchasable again, keyed by target, with one availability lookup per sales channel. */
async function findAvailableVariants(container: MedusaContainer, targets: RestockTarget[]): Promise<Map<string, RestockVariant>> {
  const variantIdsByChannel = new Map<string, string[]>()
  for (const { sales_channel_id, variant_id } of targets) {
    const variantIds = variantIdsByChannel.get(sales_channel_id) ?? []
    variantIds.push(variant_id)
    variantIdsByChannel.set(sales_channel_id, variantIds)
  }
  const lookups = await Promise.all([...variantIdsByChannel].map(async ([salesChannelId, variantIds]) =>
    [salesChannelId, await getRestockVariants(container, salesChannelId, variantIds)] as const))
  const available = new Map<string, RestockVariant>()
  for (const [salesChannelId, variants] of lookups) {
    for (const variant of variants.values()) {
      if (variant.available) available.set(targetKey({ sales_channel_id: salesChannelId, variant_id: variant.id }), variant)
    }
  }
  return available
}

// The email for one request, in the language it was made in (`localeCode`, e.g. "lt-LT"): the product and
// variant titles from the Translation Module, and the product page in that language (its English handle
// redirects to the localized one there).
async function buildEmailPayload(container: MedusaContainer, variant: RestockVariant, origin: URL, localeCode: string | null): Promise<BackInStockEmailProps> {
  const locale = toShopLocale(localeCode)
  const titles = { id: variant.id, title: variant.title, product: { id: variant.product.id, title: variant.product.title } }
  if (localeCode) {
    await applyTranslations({ localeCode, objects: [titles], container })
  }
  const url = new URL(productPagePath(variant.product.handle, locale), origin)
  url.searchParams.set("variant", variant.id)
  return { product_title: titles.product.title, variant_title: titles.title, product_url: url.toString(), locale }
}

/**
 * Sends back-in-stock emails for requests whose variant is purchasable again.
 * Requests for unavailable variants are never claimed, so they need no state
 * changes and are rechecked on every run.
 */
export async function processRestockRequestsBatch(container: MedusaContainer) {
  const restock: RestockModuleService = container.resolve(RESTOCK_MODULE)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const config = readConfig()

  const targets = await restock.listDueTargets()
  const available = await findAvailableVariants(container, targets)
  if (!available.size) {
    return { claimed: 0 }
  }
  const token = randomUUID()
  const claimed = await restock.claimDueRequests(targets.filter((target) => available.has(targetKey(target))), token, BATCH_SIZE)
  const provider = new ResendNotificationProviderService({ logger }, { api_key: config.apiKey, from: config.from, reply_to: config.replyTo })

  for (const row of claimed) {
    try {
      if (row.first_send_at && Date.now() - new Date(row.first_send_at).getTime() >= IDEMPOTENCY_SAFE_WINDOW_MS) {
        await restock.markForReview(row.id, token)
        logger.error(`Restock request ${row.id} requires operator review: idempotency window nearly expired`)
        continue
      }
      // Claims are restricted to available targets, so the lookup always succeeds.
      const variant = available.get(targetKey(row))!
      // A retry resends the message recorded on the first attempt, so the idempotent send stays identical.
      const payload = row.payload ?? (await buildEmailPayload(container, variant, config.origin, row.locale))
      if (!await restock.prepareSend(row.id, token, payload)) continue
      const providerId = await provider.sendRestock(row.email, payload, `restock/${row.id}`)
      await restock.markCompleted(row.id, token, providerId)
    } catch (error) {
      logger.error(`Restock request ${row.id} failed; retry scheduled`, error as Error)
      // After a definite refusal nothing was sent, so the next attempt starts over with a new message, however much later
      // the item is back. Not when an earlier attempt may have gone through.
      const startOver = error instanceof ResendError && error.refused && !row.first_send_at
      await restock.scheduleRetry(row.id, token, startOver)
    }
  }
  return { claimed: claimed.length }
}

const processRestockRequestsStep = createStep("process-restock-requests", async (_: Record<string, never>, { container }) => {
  return new StepResponse(await processRestockRequestsBatch(container))
})

export default createWorkflow("process-restock-requests", function (input: Record<string, never>) {
  return new WorkflowResponse(processRestockRequestsStep(input))
})
