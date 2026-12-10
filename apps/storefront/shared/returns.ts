// Customer return requests: what /api/orders/[id]/returns sends the order page and accepts back.

import type { ReturnStatus } from "@medusajs/types"

// Days after delivery an item can be returned (the policy on /returns). Matches RETURN_WINDOW_DAYS in
// apps/backend/src/lib/return-status.ts.
export const RETURN_WINDOW_DAYS = 30
// Days to hand the parcel to the carrier once the label is sent. Matches RETURN_SHIP_BY_DAYS in
// apps/backend/src/lib/return-status.ts.
export const RETURN_SHIP_BY_DAYS = 14
export const MAX_RETURN_NOTE_LENGTH = 500

// A line item quantity as Medusa sends it: a number, a numeric string or BigNumber JSON.
export type MedusaQuantity = number | string | { numeric?: number; value?: string | number } | null | undefined

function isBigNumberJson(value: unknown): value is { numeric?: unknown; value?: unknown } {
    return typeof value === "object" && value !== null
}

// Medusa quantities (shipped, delivered, return requested, ...) as plain numbers; 0 when missing or invalid.
export function toQuantity(value: unknown): number {
    const raw = isBigNumberJson(value) ? (value.numeric ?? value.value) : value
    const parsed = Number(raw ?? 0)
    return Number.isFinite(parsed) ? parsed : 0
}

export type ReturnableItem = {
    id: string
    title: string
    variant_title: string | null
    thumbnail: string | null
    // How many can still be requested now: delivered, not already returned, inside the window.
    returnable_quantity: number
    // Already asked for in an earlier request, not yet received.
    requested_quantity: number
    // ISO date the window closes, or null when nothing of this item has shipped yet.
    window_ends_at: string | null
    // Final sale, personalized or perishable: never returnable.
    final_sale: boolean
}

export type ReturnReason = {
    id: string
    label: string
}

// One return on the order, as the order page shows it (from the backend's GET /store/orders/:id/returns).
// Mirrors StoreOrderReturn in apps/backend/src/lib/return-status.ts.
export type OrderReturnStatus = {
    id: string
    display_id: number | null
    status: ReturnStatus
    requested_at: string | null
    received_at: string | null
    canceled_at: string | null
    label_url: string | null
    label_sent_at: string | null
    ship_by: string | null
    declined_at: string | null
    decline_reason: string | null
    canceled_by_customer: boolean
    items: { item_id: string; quantity: number; received_quantity: number }[]
}

export type OrderReturnsResponse = {
    items: ReturnableItem[]
    reasons: ReturnReason[]
    returns: OrderReturnStatus[]
}

export type ReturnRequestItem = {
    id: string
    quantity: number
    reason_id: string
    note?: string
}

export type ReturnRequestBody = {
    items: ReturnRequestItem[]
}

export type ReturnRequestResponse = {
    return: { id: string; display_id: number | null; status: ReturnStatus }
}
