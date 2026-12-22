import type { H3Event } from "h3"
import type { ApiMessageKey } from "~~/shared/api-errors"

import { serverFailure, customerError } from "#server/utils/errors"
import { assertMedusaResponse, fetchMedusaJson, fetchMedusaResponse, getRequestLocale, getUpstreamMessage, safeJson } from "#server/utils/medusa-proxy"
import { isMedusaId, isSecureRequest } from "#server/utils/request"

const CART_NOT_FOUND_MESSAGE = "api.cart.notFound"

// Shared by the line-item routes.
export const CART_ITEM_NOT_FOUND_MESSAGE = "api.cart.itemNotFound"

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
    // Medusa translates line items and shipping options into the cart's locale.
    locale?: string | null
}

type CartResponse = {
    cart?: StoreCartLike
}

type CartUpdatePayload = {
    shipping_address?: CartAddress
    locale?: string
}

// Gift card codes come from the loyalty plugin (backend medusa-config.ts); the cart page lists them to remove.
export const CART_FIELDS = "+items.*,+shipping_methods.*,+gift_cards.code"
const CART_COOKIE_MAX_AGE = 60 * 60 * 24 * 30

export type RecoverableCartItem = NonNullable<StoreCartLike["items"]>[number]

type RecoveryResponse = {
    success: true
    cart: StoreCartLike
    recovered: true
    recoveryMessage: ApiMessageKey
}

type RecoverPoisonedCartOptions = {
    event: H3Event
    currentCart: StoreCartLike
    nextItems: RecoverableCartItem[]
    countryCode: string | null
    // Message keys (i18n/locales/*.json) for a fresh cart left empty, and one that kept the items.
    emptyMessage: ApiMessageKey
    preservedMessage: ApiMessageKey
}

// Medusa refuses to change a cart whose payment session it cannot clear; the line-item routes then rebuild the cart.
export function isPoisonedPaymentSessionError(error: unknown): boolean {
    return getUpstreamMessage(error)?.toLowerCase().includes("payment session") ?? false
}

export function getSessionCartId(event: H3Event) {
    const cookies = parseCookies(event)
    const cartId = cookies.cart_id || cookies.cartId
    // A shopper can edit their cookies, and this goes into Medusa paths.
    return isMedusaId(cartId, "cart") ? cartId : null
}

export function getCartCookieOptions(event: H3Event) {
    return {
        path: "/",
        sameSite: "lax" as const,
        secure: isSecureRequest(event),
        maxAge: CART_COOKIE_MAX_AGE,
    }
}

// The visitor's own cart id, from the session cookie.
export function requireSessionCartId(event: H3Event): string {
    const cartId = getSessionCartId(event)

    if (!cartId) {
        throw customerError(400, CART_NOT_FOUND_MESSAGE)
    }

    return cartId
}

export function assertCartOwnership(event: H3Event, cartId: string | null | undefined) {
    if (!cartId) {
        throw customerError(400, CART_NOT_FOUND_MESSAGE)
    }

    const sessionCartId = getSessionCartId(event)

    if (!sessionCartId || sessionCartId !== cartId) {
        throw customerError(403, CART_NOT_FOUND_MESSAGE)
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

// A new cart in the region with the same variants and quantities as `items`, and nothing else: no email,
// addresses, customer, promotions or shipping methods. The items, country and the request's locale are set in the
// create request; the cart is then read back because Medusa's create response lacks the expanded item fields the
// other cart responses have.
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
    const normalizedCountryCode = countryCode?.toLowerCase().trim()
    const locale = getRequestLocale(event)

    const response = await fetchMedusaResponse(event, "/store/carts", {
        ...requestOptions,
        method: "POST",
        body: JSON.stringify({
            region_id: regionId,
            ...(lineItems.length ? { items: lineItems } : {}),
            ...(normalizedCountryCode ? { shipping_address: { country_code: normalizedCountryCode } } : {}),
            ...(locale ? { locale } : {})
        })
    })

    await assertMedusaResponse(response)

    const cartId = (await safeJson<CartResponse>(response))?.cart?.id

    if (!cartId) {
        throw serverFailure(502, "Medusa returned a cart without an id")
    }

    return retrieveExpandedCart(event, cartId, requestOptions)
}

export async function retrieveExpandedCart(event: H3Event, cartId: string, requestOptions: CartRequestOptions = {}) {
    const data = await fetchMedusaJson<{ cart?: StoreCartLike } | StoreCartLike>(
        event,
        `/store/carts/${cartId}?fields=${encodeURIComponent(CART_FIELDS)}`,
        requestOptions
    )

    return ("cart" in data ? data.cart : data) as StoreCartLike
}

// Keeps the cart's country and locale those of the shopper: a changed locale has Medusa translate the items again.
export async function syncCartContext(event: H3Event, cart: StoreCartLike, countryCode?: string | null) {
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

    const locale = getRequestLocale(event)
    if (locale && cart.locale !== locale) {
        updatePayload.locale = locale
    }

    if (!Object.keys(updatePayload).length) {
        return cart
    }

    await fetchMedusaJson(event, `/store/carts/${cart.id}`, {
        method: "POST",
        body: JSON.stringify(updatePayload)
    })

    return retrieveExpandedCart(event, cart.id)
}
