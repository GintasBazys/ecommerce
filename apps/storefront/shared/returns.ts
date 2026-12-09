// Customer return requests: what /api/orders/[id]/returns sends the order page and accepts back.

// Days after delivery an item can be returned (the policy on /returns). Matches RETURN_WINDOW_DAYS in
// apps/backend/src/lib/return-email.ts.
export const RETURN_WINDOW_DAYS = 30
export const MAX_RETURN_NOTE_LENGTH = 500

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

// Days to hand the parcel to the carrier once the label is sent. Matches RETURN_SHIP_BY_DAYS in
// apps/backend/src/lib/return-status.ts.
export const RETURN_SHIP_BY_DAYS = 14

// One return on the order, as the order page shows it (from the backend's GET /store/orders/:id/returns).
export type OrderReturnStatus = {
    id: string
    display_id: number | null
    // Medusa's status: requested, received, partially_received or canceled.
    status: string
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
    return: { id: string; display_id: number | null; status: string }
}
