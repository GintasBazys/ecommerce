import { Context } from "@medusajs/framework/types"
import type { BackInStockEmailProps } from "../../lib/email-props"
import { EntityManager } from "@medusajs/framework/mikro-orm/knex"
import { generateEntityId, InjectManager, MedusaContext, MedusaService } from "@medusajs/framework/utils"
import RestockRequest, { OPEN_REQUEST_PREDICATE } from "./models/restock-request"

export type RestockTarget = { variant_id: string; sales_channel_id: string }

export type NewRestockRequest = RestockTarget & { email: string; customer_id?: string; locale?: string | null }

/** The rendered email content, stored on the first send attempt so retries resend it unchanged. */
export type RestockEmailPayload = BackInStockEmailProps

export type ClaimedRestockRequest = RestockTarget & {
  id: string
  email: string
  locale: string | null
  first_send_at: Date | null
  payload: RestockEmailPayload | null
}

// Requests a worker may pick up: waiting out a retry delay is not due, and a
// processing row whose lease expired belongs to a worker that died mid-batch.
const DUE = `deleted_at is null and (
  (status = 'pending' and (next_attempt_at is null or next_attempt_at <= now()))
  or (status = 'processing' and lease_until < now()))`

// Every state transition after a claim is guarded by the claim token, so a
// worker whose lease was taken over cannot overwrite the new owner's state.
const RELEASE = "claim_token = null, lease_until = null, updated_at = now()"

/**
 * Owns all restock_request persistence. The lifecycle needs ON CONFLICT,
 * SKIP LOCKED and token-guarded updates, so it uses SQL instead of the
 * generated CRUD methods.
 */
export default class RestockModuleService extends MedusaService({ RestockRequest }) {
  /**
   * Creates a pending request. A matching open request makes this a no-op, so
   * repeat sign-ups never queue a second email. Returns whether a row was added.
   */
  @InjectManager()
  async createPendingRequest(input: NewRestockRequest, @MedusaContext() sharedContext: Context<EntityManager> = {}): Promise<boolean> {
    const inserted = await sharedContext.manager!.execute(
      `insert into restock_request (id, email, variant_id, sales_channel_id, customer_id, locale) values (?, ?, ?, ?, ?, ?)
       on conflict (email, variant_id, sales_channel_id) where ${OPEN_REQUEST_PREDICATE} do nothing
       returning id`,
      [generateEntityId(undefined, "restock"), input.email, input.variant_id, input.sales_channel_id, input.customer_id ?? null, input.locale ?? null],
    )
    return inserted.length > 0
  }

  @InjectManager()
  async listDueTargets(@MedusaContext() sharedContext: Context<EntityManager> = {}): Promise<RestockTarget[]> {
    return await sharedContext.manager!.execute(`select distinct variant_id, sales_channel_id from restock_request where ${DUE}`)
  }

  /**
   * Leases up to `limit` due requests for the given targets, oldest first.
   * SKIP LOCKED makes overlapping workers claim disjoint batches.
   */
  @InjectManager()
  async claimDueRequests(
    targets: RestockTarget[],
    claimToken: string,
    limit: number,
    @MedusaContext() sharedContext: Context<EntityManager> = {},
  ): Promise<ClaimedRestockRequest[]> {
    if (!targets.length) {
      return []
    }
    const pairs = targets.map(() => "(?, ?)").join(", ")
    return await sharedContext.manager!.execute(
      `with candidates as (
        select id from restock_request where ${DUE} and (variant_id, sales_channel_id) in (${pairs})
        order by coalesce(next_attempt_at, created_at), created_at limit ? for update skip locked
      ) update restock_request r set status = 'processing', claim_token = ?, lease_until = now() + interval '10 minutes', updated_at = now()
        from candidates where r.id = candidates.id
        returning r.id, r.email, r.locale, r.variant_id, r.sales_channel_id, r.first_send_at, r.payload`,
      [...targets.flatMap((target) => [target.variant_id, target.sales_channel_id]), limit, claimToken],
    )
  }

  /**
   * Records the exact message and starts the provider idempotency window before
   * the external call. Returns false when the lease is no longer held.
   */
  @InjectManager()
  async prepareSend(
    id: string,
    claimToken: string,
    payload: RestockEmailPayload,
    @MedusaContext() sharedContext: Context<EntityManager> = {},
  ): Promise<boolean> {
    const rows = await sharedContext.manager!.execute(
      `update restock_request set payload = coalesce(payload, ?::jsonb), first_send_at = coalesce(first_send_at, now()), updated_at = now()
       where id = ? and claim_token = ? and lease_until > now() returning id`,
      [JSON.stringify(payload), id, claimToken],
    )
    return rows.length > 0
  }

  @InjectManager()
  async markCompleted(id: string, claimToken: string, providerId: string, @MedusaContext() sharedContext: Context<EntityManager> = {}): Promise<void> {
    await sharedContext.manager!.execute(
      `update restock_request set status = 'completed', provider_id = ?, ${RELEASE} where id = ? and claim_token = ?`,
      [providerId, id, claimToken],
    )
  }

  @InjectManager()
  async markForReview(id: string, claimToken: string, @MedusaContext() sharedContext: Context<EntityManager> = {}): Promise<void> {
    await sharedContext.manager!.execute(
      `update restock_request set status = 'review', ${RELEASE} where id = ? and claim_token = ?`,
      [id, claimToken],
    )
  }

  /**
   * Returns the request to the queue with exponential backoff (5 minutes doubling, capped at 1 hour). `startOver` drops
   * the recorded message and its idempotency window, for a send that certainly didn't happen.
   */
  @InjectManager()
  async scheduleRetry(id: string, claimToken: string, startOver: boolean, @MedusaContext() sharedContext: Context<EntityManager> = {}): Promise<void> {
    await sharedContext.manager!.execute(
      `update restock_request set status = 'pending', attempts = attempts + 1,
       next_attempt_at = now() + (least(3600, 300 * power(2, least(attempts, 4))) * interval '1 second'),
       ${startOver ? "first_send_at = null, payload = null," : ""} ${RELEASE}
       where id = ? and claim_token = ?`,
      [id, claimToken],
    )
  }
}
