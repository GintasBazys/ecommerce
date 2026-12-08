import type { H3Event } from "h3"

import { assertMedusaResponse, fetchMedusaJson, fetchMedusaResponse, safeJson } from "#server/utils/medusa-proxy"

type CartAddress = {
    country_code?: string | null
    [key: string]: unknown
}

export type StoreCartLike = {
    id: string
    region_id?: string | null
    items?: Array<{
        id: string
        variant_id?: string | null
        quantity?: number | null
    }> | null
    shipping_address?: CartAddress | null
    billing_address?: CartAddress | null
}

type CartResponse = {
    cart?: StoreCartLike
}

type CartUpdatePayload = {
    shipping_address?: CartAddress
}

const CART_FIELDS = "+items.*,+shipping_methods.*"
const CART_COOKIE_MAX_AGE = 60 * 60 * 24 * 30

export type RecoverableCartItem = NonNullable<StoreCartLike["items"]>[number]

type ErrorWithUpstreamData = {
    statusMessage?: string
    upstreamMessage?: string
}

type RecoveryResponse = {
    success: true
    cart: StoreCartLike
    recovered: true
    recoveryMessage: string
}

type RecoverPoisonedCartOptions = {
    event: H3Event
    currentCart: StoreCartLike
    nextItems: RecoverableCartItem[]
    countryCode: string | null
    emptyMessage: string
    preservedMessage: string
}

export function isPoisonedPaymentSessionError(error: unknown): error is { statusMessage?: string } {
    if (typeof error !== "object" || error === null) {
        return false
    }

    const typedError = error as ErrorWithUpstreamData
    const message = typedError.upstreamMessage || typedError.statusMessage || ""

    return message.toLowerCase().includes("payment session")
}

export function getSessionCartId(event: H3Event) {
    const cookies = parseCookies(event)
    return cookies.cart_id || cookies.cartId || null
}

export function getCartCookieOptions(event: H3Event) {
    const forwardedProto = getHeader(event, "x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase()
    const protocol = forwardedProto || getRequestURL(event).protocol.replace(":", "")

    return {
        path: "/",
        sameSite: "lax" as const,
        secure: protocol === "https",
        maxAge: CART_COOKIE_MAX_AGE,
    }
}

export function assertCartOwnership(event: H3Event, cartId: string | null | undefined) {
    if (!cartId) {
        throw createError({ statusCode: 400, statusMessage: "Cart ID is required." })
    }

    const sessionCartId = getSessionCartId(event)

    if (!sessionCartId || sessionCartId !== cartId) {
        throw createError({ statusCode: 403, statusMessage: "This cart is not available for this session." })
    }

    return sessionCartId
}

export async function recoverPoisonedCart({
    event,
    currentCart,
    nextItems,
    countryCode,
    emptyMessage,
    preservedMessage
}: RecoverPoisonedCartOptions): Promise<RecoveryResponse | null> {
    const regionId = currentCart.region_id ?? (getCookie(event, "region_id") || null)

    if (!regionId) {
        return null
    }

    const replacementCart = await createCartWithItems(event, regionId, countryCode, nextItems)
    setCookie(event, "cart_id", replacementCart.id, getCartCookieOptions(event))

    return {
        success: true,
        cart: replacementCart,
        recovered: true,
        recoveryMessage: nextItems.length ? preservedMessage : emptyMessage
    }
}

// `cookie` replaces the shopper's cookies on the Medusa requests; an empty string sends none, so the cart is
// created without a customer session.
type CartRequestOptions = {
    cookie?: string
}

type CartLineItemInput = {
    variant_id: string
    quantity: number
}

// A new cart in the region with the same variants and quantities as `items`, and nothing else: no email,
// addresses, customer, promotions or shipping methods.
export async function createCartWithItems(
    event: H3Event,
    regionId: string,
    countryCode: string | null,
    items: RecoverableCartItem[],
    requestOptions: CartRequestOptions = {}
) {
    const lineItems = items.flatMap((item) =>
        item.variant_id && item.quantity && item.quantity > 0 ? [{ variant_id: item.variant_id, quantity: item.quantity }] : []
    )
    const cart = await createCartForRegion(event, regionId, countryCode, requestOptions, lineItems)

    // The create response does not carry the expanded item fields the other cart responses have.
    return retrieveExpandedCart(event, cart.id, requestOptions)
}

export async function createCartForRegion(
    event: H3Event,
    regionId: string,
    countryCode: string | null,
    requestOptions: CartRequestOptions = {},
    items: CartLineItemInput[] = []
) {
    // Medusa adds the line items as part of creating the cart, in one request.
    const response = await fetchMedusaResponse(event, "/store/carts", {
        ...requestOptions,
        method: "POST",
        body: JSON.stringify(items.length ? { region_id: regionId, items } : { region_id: regionId })
    })

    await assertMedusaResponse(response, "Failed to create cart")

    const payload = await safeJson<CartResponse>(response)
    const cart = payload?.cart

    if (!cart?.id) {
        throw createError({ statusCode: 502, statusMessage: "Invalid Medusa cart response" })
    }

    return syncCartCountry(event, cart, countryCode, requestOptions)
}

export async function retrieveExpandedCart(event: H3Event, cartId: string, requestOptions: CartRequestOptions = {}) {
    const data = await fetchMedusaJson<{ cart?: StoreCartLike } | StoreCartLike>(
        event,
        `/store/carts/${cartId}?fields=${encodeURIComponent(CART_FIELDS)}`,
        requestOptions
    )

    return ("cart" in data ? data.cart : data) as StoreCartLike
}

export async function syncCartCountry(event: H3Event, cart: StoreCartLike, countryCode?: string | null, requestOptions: CartRequestOptions = {}) {
    const normalizedCountryCode = countryCode?.toLowerCase().trim()
    const updatePayload: CartUpdatePayload = {}

    const currentCountryCode =
        cart.shipping_address?.country_code?.toLowerCase() ?? cart.billing_address?.country_code?.toLowerCase() ?? null

    if (normalizedCountryCode && currentCountryCode !== normalizedCountryCode) {
        updatePayload.shipping_address = {
            ...(cart.shipping_address ?? {}),
            country_code: normalizedCountryCode
        }
    }

    if (!Object.keys(updatePayload).length) {
        return cart
    }

    await fetchMedusaJson(event, `/store/carts/${cart.id}`, {
        ...requestOptions,
        method: "POST",
        body: JSON.stringify(updatePayload)
    })

    return retrieveExpandedCart(event, cart.id, requestOptions)
}
