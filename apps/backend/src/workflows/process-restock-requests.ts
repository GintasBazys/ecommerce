import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { MedusaContainer } from "@medusajs/framework/types"
import { randomUUID } from "crypto"
import { getRestockVariants, RestockVariant } from "../lib/restock-availability"
import ResendNotificationProviderService from "../modules/resend/service"
import { RESTOCK_MODULE } from "../modules/restock"
import RestockModuleService, { RestockTarget } from "../modules/restock/service"

const BATCH_SIZE = 50
// Resend retains idempotency keys for 24 hours. Hold uncertain sends before that window expires.
const IDEMPOTENCY_SAFE_WINDOW_MS = 23 * 60 * 60 * 1000

function readConfig() {
  const { RESEND_API_KEY, RESEND_FROM_EMAIL, STOREFRONT_URL } = process.env
  if (!RESEND_API_KEY || !RESEND_FROM_EMAIL || !STOREFRONT_URL) {
    throw new Error("Restock job requires RESEND_API_KEY, RESEND_FROM_EMAIL and STOREFRONT_URL")
  }
  const origin = new URL(STOREFRONT_URL)
  if (!["https:", "http:"].includes(origin.protocol) || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
    throw new Error("STOREFRONT_URL must be an HTTP(S) origin")
  }
  return { apiKey: RESEND_API_KEY, from: RESEND_FROM_EMAIL, origin }
}

type AvailableTarget = { target: RestockTarget; variant: RestockVariant }

const targetKey = (target: RestockTarget) => `${target.sales_channel_id}\n${target.variant_id}`

/** Resolves which waiting (variant, channel) pairs are purchasable now, with one availability lookup per channel. */
async function findAvailableTargets(container: MedusaContainer, targets: RestockTarget[]): Promise<Map<string, AvailableTarget>> {
  const variantIdsByChannel = new Map<string, string[]>()
  for (const target of targets) {
    variantIdsByChannel.set(target.sales_channel_id, [...variantIdsByChannel.get(target.sales_channel_id) ?? [], target.variant_id])
  }
  const available = new Map<string, AvailableTarget>()
  for (const [salesChannelId, variantIds] of variantIdsByChannel) {
    for (const variant of (await getRestockVariants(container, salesChannelId, variantIds)).values()) {
      if (!variant.available) continue
      const target = { variant_id: variant.id, sales_channel_id: salesChannelId }
      available.set(targetKey(target), { target, variant })
    }
  }
  return available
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

  const available = await findAvailableTargets(container, await restock.listDueTargets())
  if (!available.size) {
    return { claimed: 0 }
  }
  const token = randomUUID()
  const claimed = await restock.claimDueRequests([...available.values()].map(({ target }) => target), token, BATCH_SIZE)
  const provider = new ResendNotificationProviderService({ logger }, { api_key: config.apiKey, from: config.from })

  for (const row of claimed) {
    try {
      if (row.first_send_at && Date.now() - new Date(row.first_send_at).getTime() >= IDEMPOTENCY_SAFE_WINDOW_MS) {
        await restock.markForReview(row.id, token)
        logger.error(`Restock request ${row.id} requires operator review: idempotency window nearly expired`)
        continue
      }
      // Claims are restricted to available targets, so the lookup always succeeds.
      const { variant } = available.get(targetKey(row))!
      const url = new URL(`/product/${encodeURIComponent(variant.product.handle)}`, config.origin)
      url.searchParams.set("variant", row.variant_id)
      // A retry resends the message recorded on the first attempt, so the idempotent send stays identical.
      const payload = row.payload ?? { product_title: variant.product.title, variant_title: variant.title, product_url: url.toString() }
      if (!await restock.prepareSend(row.id, token, payload)) continue
      const providerId = await provider.sendRestock(row.email, payload, `restock/${row.id}`)
      await restock.markCompleted(row.id, token, providerId)
    } catch (error) {
      logger.error(`Restock request ${row.id} failed; retry scheduled: ${error instanceof Error ? error.message : String(error)}`)
      await restock.scheduleRetry(row.id, token)
    }
  }
  return { claimed: claimed.length }
}

const processStep = createStep("process-restock-requests-step", async (_: Record<string, never>, { container }) => {
  return new StepResponse(await processRestockRequestsBatch(container))
})

export default createWorkflow("process-restock-requests", function (input: Record<string, never>) {
  return new WorkflowResponse(processStep(input))
})
