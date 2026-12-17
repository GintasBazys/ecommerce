import type { Translate } from "~/types/i18n"

export enum ORDER_STATUS {
    pending = "pending",
    completed = "completed",
    canceled = "canceled",
    requires_action = "requires_action"
}

export enum PAYMENT_STATUS {
    not_paid = "not_paid",
    awaiting = "awaiting",
    authorized = "authorized",
    partially_authorized = "partially_authorized",
    captured = "captured",
    partially_captured = "partially_captured",
    partially_refunded = "partially_refunded",
    refunded = "refunded",
    requires_action = "requires_action",
    canceled = "canceled"
}

export enum FULFILLMENT_STATUS {
    not_fulfilled = "not_fulfilled",
    partially_fulfilled = "partially_fulfilled",
    fulfilled = "fulfilled",
    partially_shipped = "partially_shipped",
    shipped = "shipped",
    partially_delivered = "partially_delivered",
    delivered = "delivered",
    canceled = "canceled"
}

export type StoreOrderStatus = `${ORDER_STATUS}`
export type StorePaymentStatus = `${PAYMENT_STATUS}`
export type StoreFulfillmentStatus = `${FULFILLMENT_STATUS}`

type StorefrontOrderStatusSource = {
    status?: string | null
    payment_status?: string | null
    fulfillment_status?: string | null
}

// Each status's message key under `orders.status` (see i18n/locales); the formatters below take the
// app's `t` to turn it into text.
const paymentStatusKeys: Record<PAYMENT_STATUS, string> = {
    [PAYMENT_STATUS.not_paid]: "notPaid",
    [PAYMENT_STATUS.awaiting]: "awaitingPayment",
    [PAYMENT_STATUS.authorized]: "authorized",
    [PAYMENT_STATUS.partially_authorized]: "partiallyAuthorized",
    [PAYMENT_STATUS.captured]: "paid",
    [PAYMENT_STATUS.partially_captured]: "partiallyPaid",
    [PAYMENT_STATUS.partially_refunded]: "partiallyRefunded",
    [PAYMENT_STATUS.refunded]: "refunded",
    [PAYMENT_STATUS.requires_action]: "requiresAction",
    [PAYMENT_STATUS.canceled]: "canceled"
}

const fulfillmentStatusKeys: Record<FULFILLMENT_STATUS, string> = {
    [FULFILLMENT_STATUS.not_fulfilled]: "notFulfilled",
    [FULFILLMENT_STATUS.partially_fulfilled]: "partiallyFulfilled",
    [FULFILLMENT_STATUS.fulfilled]: "fulfilled",
    [FULFILLMENT_STATUS.partially_shipped]: "partiallyShipped",
    [FULFILLMENT_STATUS.shipped]: "shipped",
    [FULFILLMENT_STATUS.partially_delivered]: "partiallyDelivered",
    [FULFILLMENT_STATUS.delivered]: "delivered",
    [FULFILLMENT_STATUS.canceled]: "canceled"
}

// The fulfillment statuses the order summary reports, most advanced first.
const summaryFulfillmentStatuses: FULFILLMENT_STATUS[] = [
    FULFILLMENT_STATUS.delivered,
    FULFILLMENT_STATUS.partially_delivered,
    FULFILLMENT_STATUS.shipped,
    FULFILLMENT_STATUS.partially_shipped,
    FULFILLMENT_STATUS.fulfilled,
    FULFILLMENT_STATUS.partially_fulfilled
]

// A status Medusa added after these lists were written is shown as its words ("on_hold" → "On Hold").
function formatUnknownStatus(status: string | null | undefined, fallbackKey: string, t: Translate): string {
    if (!status) {
        return t(`orders.status.${fallbackKey}`)
    }

    return status
        .split("_")
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ")
}

function orderSummaryStatusKey(order: StorefrontOrderStatusSource | null | undefined): string {
    if (!order) {
        return "processing"
    }

    if (order.status === ORDER_STATUS.canceled || order.fulfillment_status === FULFILLMENT_STATUS.canceled) {
        return "canceled"
    }

    if (order.status === ORDER_STATUS.requires_action || order.payment_status === PAYMENT_STATUS.requires_action) {
        return "requiresAction"
    }

    const fulfillment = summaryFulfillmentStatuses.find((status) => order.fulfillment_status === status)

    if (fulfillment) {
        return fulfillmentStatusKeys[fulfillment]
    }

    if (order.status === ORDER_STATUS.completed) {
        return "completed"
    }

    if (order.payment_status === PAYMENT_STATUS.not_paid || order.payment_status === PAYMENT_STATUS.awaiting) {
        return "awaitingPayment"
    }

    return "processing"
}

export function formatStorefrontOrderStatus(order: StorefrontOrderStatusSource | null | undefined, t: Translate): string {
    return t(`orders.status.${orderSummaryStatusKey(order)}`)
}

export function formatPaymentStatus(status: string | null | undefined, t: Translate): string {
    const key = paymentStatusKeys[status as PAYMENT_STATUS]

    return key ? t(`orders.status.${key}`) : formatUnknownStatus(status, "awaitingPayment", t)
}

export function formatFulfillmentStatus(status: string | null | undefined, t: Translate): string {
    const key = fulfillmentStatusKeys[status as FULFILLMENT_STATUS]

    return key ? t(`orders.status.${key}`) : formatUnknownStatus(status, "notFulfilled", t)
}
