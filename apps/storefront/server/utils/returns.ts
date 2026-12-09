import type { OrderDTO } from "@medusajs/types"
import type { H3Event } from "h3"

import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import {
    MAX_RETURN_NOTE_LENGTH,
    type OrderReturnStatus,
    RETURN_WINDOW_DAYS,
    type ReturnableItem,
    type ReturnReason,
    type ReturnRequestItem
} from "~~/shared/returns"

const DAY_MS = 24 * 60 * 60 * 1000

// Order fields the return rules read, on top of Medusa's defaults (which include `*items.detail` and
// `*items.variant.product`). The fulfillment fields are allowed by the backend for this storefront-only
// route (STORE_ORDER_RETURN_FIELDS in apps/backend/src/api/middlewares.ts).
export const RETURN_ORDER_FIELDS =
    "+customer_id,+cart.id,+fulfillments.delivered_at,+fulfillments.shipped_at,+fulfillments.items.line_item_id"

// Shipping orders are marked delivered by hand in the admin. Until they are, a shipped item counts as
// delivered this many days after shipping (the longest delivery time on /shipping), so the window
// still starts and customers aren't stuck when nobody marks the delivery.
export const ASSUMED_DELIVERY_DAYS = 7

// Product metadata key that marks final-sale items (final sale, personalized, perishable), which
// can't be returned. Set it in the admin on the product: final_sale = true.
export const FINAL_SALE_METADATA_KEY = "final_sale"

type Quantity = number | string | { numeric?: number; value?: string | number } | null | undefined

type ReturnOrderItem = {
    id: string
    title?: string | null
    product_title?: string | null
    variant_title?: string | null
    thumbnail?: string | null
    variant?: { product?: { metadata?: Record<string, unknown> | null } | null } | null
    detail?: {
        shipped_quantity?: Quantity
        delivered_quantity?: Quantity
        return_requested_quantity?: Quantity
        return_received_quantity?: Quantity
        written_off_quantity?: Quantity
    } | null
}

type ReturnOrderFulfillment = {
    delivered_at?: string | Date | null
    shipped_at?: string | Date | null
    items?: ({ line_item_id?: string | null } | null)[] | null
}

// The parts of a store order (fetched with RETURN_ORDER_FIELDS) the return rules use.
export type ReturnOrder = Pick<OrderDTO, "id" | "email" | "customer_id"> & {
    status?: string | null
    items?: ReturnOrderItem[] | null
    fulfillments?: ReturnOrderFulfillment[] | null
    cart?: { id?: string | null } | null
}

// Medusa sends quantities as numbers, numeric strings or BigNumber JSON.
function toQuantity(value: Quantity): number {
    if (value === null || value === undefined) {
        return 0
    }

    const raw = typeof value === "object" ? (value.numeric ?? value.value) : value
    const parsed = Number(raw)
    return Number.isFinite(parsed) ? parsed : 0
}

function isFinalSale(item: ReturnOrderItem): boolean {
    const value = item.variant?.product?.metadata?.[FINAL_SALE_METADATA_KEY]
    return value === true || value === "true"
}

// When the item counts as delivered: its delivery date, or ASSUMED_DELIVERY_DAYS after it shipped.
function arrivedAt(fulfillment: ReturnOrderFulfillment): number {
    if (fulfillment.delivered_at) {
        return new Date(fulfillment.delivered_at).getTime()
    }

    return fulfillment.shipped_at ? new Date(fulfillment.shipped_at).getTime() + ASSUMED_DELIVERY_DAYS * DAY_MS : Number.NaN
}

// When the item's last shipment arrived: the latest shipped or delivered fulfillment that contains it.
// Fulfillments without item lines fall back to the latest one of the order.
function lastArrivedAt(item: ReturnOrderItem, fulfillments: ReturnOrderFulfillment[]): Date | null {
    const sent = fulfillments.filter((fulfillment) => Number.isFinite(arrivedAt(fulfillment)))
    const containing = sent.filter((fulfillment) => fulfillment.items?.some((line) => line?.line_item_id === item.id))
    const candidates = containing.length ? containing : sent.filter((fulfillment) => !fulfillment.items?.length)
    const times = candidates.map(arrivedAt)

    return times.length ? new Date(Math.max(...times)) : null
}

export function getReturnableItems(order: ReturnOrder, now: Date = new Date()): ReturnableItem[] {
    if (order.status === "canceled") {
        return []
    }

    const fulfillments = order.fulfillments ?? []

    return (order.items ?? []).map((item) => {
        const detail = item.detail ?? {}
        const requested = toQuantity(detail.return_requested_quantity)
        const sent = Math.max(toQuantity(detail.delivered_quantity), toQuantity(detail.shipped_quantity))
        const remaining = sent - requested - toQuantity(detail.return_received_quantity) - toQuantity(detail.written_off_quantity)
        const arrived = lastArrivedAt(item, fulfillments)
        const windowEndsAt = arrived ? new Date(arrived.getTime() + RETURN_WINDOW_DAYS * DAY_MS) : null
        const inWindow = Boolean(windowEndsAt && now.getTime() <= windowEndsAt.getTime())
        const finalSale = isFinalSale(item)

        return {
            id: item.id,
            title: item.product_title || item.title || "Item",
            variant_title: item.variant_title || null,
            thumbnail: item.thumbnail || null,
            returnable_quantity: inWindow && !finalSale ? Math.max(0, remaining) : 0,
            requested_quantity: Math.max(0, requested),
            window_ends_at: windowEndsAt?.toISOString() ?? null,
            final_sale: finalSale
        }
    })
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value)
}

function badRequest(statusMessage: string): never {
    throw createError({ statusCode: 400, statusMessage })
}

// Checks a return request against what this order allows right now, and keeps only the known fields,
// so nothing else from the browser (receive_now, location_id, ...) reaches Medusa.
export function validateReturnRequest(body: unknown, returnable: ReturnableItem[], reasons: ReturnReason[]): ReturnRequestItem[] {
    const items = isRecord(body) ? body.items : undefined

    if (!Array.isArray(items) || !items.length) {
        badRequest("Choose at least one item to return")
    }

    const returnableById = new Map(returnable.map((item) => [item.id, item]))
    const reasonIds = new Set(reasons.map((reason) => reason.id))
    const seen = new Set<string>()

    return items.map((entry): ReturnRequestItem => {
        if (!isRecord(entry) || typeof entry.id !== "string") {
            badRequest("Choose at least one item to return")
        }

        const item = returnableById.get(entry.id)
        if (!item || !item.returnable_quantity || seen.has(entry.id)) {
            badRequest("One of the items can't be returned")
        }
        seen.add(entry.id)

        const quantity = entry.quantity
        if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > item.returnable_quantity) {
            badRequest(`Choose up to ${item.returnable_quantity} of ${item.title}`)
        }

        if (typeof entry.reason_id !== "string" || !reasonIds.has(entry.reason_id)) {
            badRequest(`Choose a reason for returning ${item.title}`)
        }

        const note = typeof entry.note === "string" ? entry.note.trim() : ""
        if (note.length > MAX_RETURN_NOTE_LENGTH) {
            badRequest(`Keep the note under ${MAX_RETURN_NOTE_LENGTH} characters`)
        }

        return { id: item.id, quantity, reason_id: entry.reason_id, ...(note ? { note } : {}) }
    })
}

type ReturnReasonsResponse = { return_reasons?: { id: string; label?: string | null; value?: string | null }[] }

export async function fetchReturnReasons(event: H3Event): Promise<ReturnReason[]> {
    const response = await fetchMedusaJson<ReturnReasonsResponse>(
        event,
        "/store/return-reasons?fields=id,label,value&limit=100&order=created_at",
        { method: "GET" },
        "Could not load return reasons"
    )

    return (response.return_reasons ?? []).map((reason) => ({ id: reason.id, label: reason.label || reason.value || "Other" }))
}

type ShippingOptionsResponse = { shipping_options?: { id: string; amount?: number | null }[] }

// The cheapest return shipping option for the order's cart; the shop seeds a free one
// (apps/backend/src/scripts/seed-returns.ts). Shoppers don't choose it, so the browser never sends one.
export async function fetchReturnShippingOptionId(event: H3Event, cartId: string | null | undefined): Promise<string> {
    const unavailable = () => createError({ statusCode: 503, statusMessage: "Returns are unavailable right now. Please contact us." })

    if (!cartId) {
        throw unavailable()
    }

    const params = new URLSearchParams({ cart_id: cartId, is_return: "true", fields: "id,amount" })
    const response = await fetchMedusaJson<ShippingOptionsResponse>(event, `/store/shipping-options?${params.toString()}`, { method: "GET" })
    const [cheapest] = [...(response.shipping_options ?? [])].sort((a, b) => Number(a.amount ?? 0) - Number(b.amount ?? 0))

    if (!cheapest) {
        throw unavailable()
    }

    return cheapest.id
}

export async function fetchOrderReturns(event: H3Event, orderId: string): Promise<OrderReturnStatus[]> {
    const response = await fetchMedusaJson<{ returns?: OrderReturnStatus[] }>(
        event,
        `/store/orders/${encodeURIComponent(orderId)}/returns`,
        { method: "GET" },
        "Could not load returns"
    )

    return response.returns ?? []
}

// Medusa return ids from a route param (`return_` followed by letters and digits); anything else is rejected.
export function parseReturnIdParam(param: unknown): string {
    if (typeof param !== "string" || !/^return_[a-zA-Z0-9]+$/.test(param)) {
        throw createError({ statusCode: 400, statusMessage: "Invalid return ID" })
    }

    return param
}
