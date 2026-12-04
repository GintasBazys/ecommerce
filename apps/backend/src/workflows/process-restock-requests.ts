import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { MedusaContainer } from "@medusajs/framework/types"
import { randomUUID } from "crypto"
import { restockAvailability } from "../lib/restock-availability"
import ResendNotificationProviderService from "../modules/resend/service"
import { BackInStockEmailProps } from "../modules/resend/emails/back-in-stock"

type Claim = { id: string; email: string; variant_id: string; sales_channel_id: string; claim_token: string; first_send_at: Date | null; payload: BackInStockEmailProps | null }

export async function processRestockRequestsBatch(container: MedusaContainer) {
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL || !process.env.STOREFRONT_URL) {
    throw new Error("Restock job requires RESEND_API_KEY, RESEND_FROM_EMAIL and STOREFRONT_URL")
  }
  const origin = new URL(process.env.STOREFRONT_URL)
  if (!["https:", "http:"].includes(origin.protocol) || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
    throw new Error("STOREFRONT_URL must be an HTTP(S) origin")
  }
  const provider = new ResendNotificationProviderService({ logger }, { api_key: process.env.RESEND_API_KEY, from: process.env.RESEND_FROM_EMAIL })
  const token = randomUUID()
  // SKIP LOCKED makes overlapping workers claim disjoint batches. Each claim has a lease.
  const claimed = await db.raw(`with candidates as (
    select id from restock_request where deleted_at is null and
      ((status = 'pending' and (next_attempt_at is null or next_attempt_at <= now())) or (status = 'processing' and lease_until < now()))
    order by coalesce(next_attempt_at, created_at), created_at limit 50 for update skip locked
  ) update restock_request r set status = 'processing', claim_token = ?, lease_until = now() + interval '10 minutes', updated_at = now()
    from candidates where r.id = candidates.id returning r.*`, [token])
  for (const row of claimed.rows as Claim[]) {
    try {
      // Resend retains idempotency keys for 24 hours. Hold uncertain sends before that window expires.
      if (row.first_send_at && Date.now() - new Date(row.first_send_at).getTime() >= 23 * 60 * 60 * 1000) {
        await db.raw(`update restock_request set status = 'review', claim_token = null, lease_until = null, updated_at = now() where id = ? and claim_token = ?`, [row.id, token])
        logger.error(`Restock request ${row.id} requires operator review: idempotency window nearly expired`)
        continue
      }
      const state = await restockAvailability(container, row.variant_id, row.sales_channel_id)
      if (!state.eligible || !state.available) {
        // Align with the next five-minute cron boundary, rather than adding
        // five minutes to the processing time and accidentally missing a run.
        await db.raw(`update restock_request set status = 'pending', claim_token = null, lease_until = null, next_attempt_at = date_trunc('minute', now()) + (5 - extract(minute from now())::int % 5) * interval '1 minute', updated_at = now() where id = ? and claim_token = ?`, [row.id, token])
        continue
      }
      const url = new URL(`/product/${encodeURIComponent(state.variant.product!.handle)}`, origin)
      url.searchParams.set("variant", row.variant_id)
      const payload = row.payload ?? { product_title: state.variant.product!.title, variant_title: state.variant.title, product_url: url.toString() }
      // Record the exact message and start the idempotency window before making the external call.
      const prepared = await db.raw(`update restock_request set payload = coalesce(payload, ?::jsonb), first_send_at = coalesce(first_send_at, now()), updated_at = now() where id = ? and claim_token = ? and lease_until > now() returning id`, [JSON.stringify(payload), row.id, token])
      if (!prepared.rows.length) continue
      const providerId = await provider.sendRestock(row.email, payload, `restock/${row.id}`)
      await db.raw(`update restock_request set status = 'completed', provider_id = ?, claim_token = null, lease_until = null, updated_at = now() where id = ? and claim_token = ?`, [providerId, row.id, token])
    } catch {
      logger.error(`Restock request ${row.id} failed; retry scheduled`)
      await db.raw(`update restock_request set status = 'pending', attempts = attempts + 1, next_attempt_at = now() + (least(3600, 300 * power(2, least(attempts, 4))) * interval '1 second'), claim_token = null, lease_until = null, updated_at = now() where id = ? and claim_token = ?`, [row.id, token])
    }
  }
  return { claimed: claimed.rows.length }
}

const processStep = createStep("process-restock-requests-step", async (_: Record<string, never>, { container }) => {
  return new StepResponse(await processRestockRequestsBatch(container))
})

export default createWorkflow("process-restock-requests", function (input: Record<string, never>) {
  return new WorkflowResponse(processStep(input))
})
