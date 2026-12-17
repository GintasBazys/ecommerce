// Google Analytics 4 event payloads, built from Medusa data. Payloads carry IDs, prices, currency and
// quantities only: never an email, name or address.

// Amounts are Medusa's major units (10.5 is €10.50), tax included, as the shop shows them.
export type AnalyticsItem = {
    // The product ID: unlike its title and handle it is the same on every language's pages, so it is
    // what reports should group products by.
    item_id: string
    item_name?: string
    item_variant?: string
    price?: number
    quantity?: number
}

export type EcommerceParams = {
    currency: string
    value: number
    items: AnalyticsItem[]
}

export type PurchaseParams = EcommerceParams & {
    // The order ID. GA also drops a repeated purchase with the same transaction ID.
    transaction_id: string
    tax?: number
    shipping?: number
}

// GA4's recommended events where one fits (https://developers.google.com/analytics/devguides/collection/ga4/reference/events),
// custom ones otherwise.
export type AnalyticsEvents = {
    add_to_cart: EcommerceParams
    remove_from_cart: EcommerceParams
    begin_checkout: EcommerceParams
    purchase: PurchaseParams
    sign_up: { method: string }
    login: { method: string }
    newsletter_subscribed: Record<string, never>
    contact_form_submitted: { has_subject: boolean; has_order_number: boolean }
    review_submitted: { item_id: string; rating: number }
}

type LineItemLike = {
    product_id?: string | null
    variant_id?: string | null
    product_title?: string | null
    variant_title?: string | null
    // Medusa sends amounts as numbers or BigNumber values.
    quantity?: unknown
    unit_price?: unknown
    total?: unknown
}

type VariantLike = {
    id?: string
    title?: string | null
    calculated_price?: { calculated_amount?: number | null; calculated_amount_with_tax?: number | null } | null
}

type ProductLike = { id?: string; title?: string | null }

function toAmount(value: unknown): number | undefined {
    const amount = Number(value)
    return value !== null && value !== undefined && value !== "" && Number.isFinite(amount) ? amount : undefined
}

function roundAmount(value: number): number {
    return Math.round(value * 100) / 100
}

function itemsValue(items: AnalyticsItem[]): number {
    return roundAmount(items.reduce((sum, item) => sum + (item.price ?? 0) * (item.quantity ?? 1), 0))
}

// A cart or order line. The unit price is the line total over its quantity, so discounts and tax are in it.
export function lineItemToAnalyticsItem(item: LineItemLike): AnalyticsItem | null {
    const itemId = item.product_id || item.variant_id

    if (!itemId) {
        return null
    }

    const quantity = toAmount(item.quantity) ?? 1
    const total = toAmount(item.total)
    const price = total !== undefined && quantity > 0 ? roundAmount(total / quantity) : toAmount(item.unit_price)

    return {
        item_id: itemId,
        item_name: item.product_title || undefined,
        item_variant: item.variant_title || undefined,
        price,
        quantity
    }
}

export function lineItemsParams(currency: string, lineItems: LineItemLike[] | null | undefined, value?: unknown): EcommerceParams {
    const items = (lineItems ?? []).flatMap((item) => lineItemToAnalyticsItem(item) ?? [])

    return { currency: currency.toUpperCase(), value: toAmount(value) ?? itemsValue(items), items }
}

export function addToCartParams(
    currency: string,
    product: ProductLike | null | undefined,
    variant: VariantLike,
    quantity: number
): EcommerceParams | null {
    const itemId = product?.id || variant.id

    if (!itemId) {
        return null
    }

    const price = toAmount(variant.calculated_price?.calculated_amount_with_tax) ?? toAmount(variant.calculated_price?.calculated_amount)
    const items: AnalyticsItem[] = [
        { item_id: itemId, item_name: product?.title || undefined, item_variant: variant.title || undefined, price, quantity }
    ]

    return { currency: currency.toUpperCase(), value: itemsValue(items), items }
}

type OrderLike = {
    id: string
    currency_code?: string | null
    total?: unknown
    tax_total?: unknown
    shipping_total?: unknown
    items?: LineItemLike[] | null
}

export function purchaseParams(order: OrderLike, fallbackCurrency: string): PurchaseParams {
    return {
        ...lineItemsParams(order.currency_code || fallbackCurrency, order.items, order.total),
        transaction_id: order.id,
        tax: toAmount(order.tax_total),
        shipping: toAmount(order.shipping_total)
    }
}
