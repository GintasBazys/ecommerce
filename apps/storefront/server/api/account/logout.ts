import type { RecoverableCartItem } from "#server/utils/cart"
import type { H3Event } from "h3"

import { createCartWithItems, getCartCookieOptions, getSessionCartId, retrieveExpandedCart } from "#server/utils/cart"
import { assertMedusaResponse, fetchMedusaResponse, toUpstreamError } from "#server/utils/medusa-proxy"

type SignedInCart = {
    region_id?: string | null
    items?: RecoverableCartItem[] | null
}

// The signed-in cart carries the customer's email, addresses and account link. After logout the browser gets a
// new anonymous cart with the same items instead, so a guest checkout on this device starts empty. If that
// fails the cart is dropped rather than left behind.
async function replaceCartForGuest(event: H3Event, signedInCart: SignedInCart | null): Promise<void> {
    const regionId = signedInCart?.region_id ?? (getCookie(event, "region_id") || null)

    if (!signedInCart || !regionId) {
        deleteCookie(event, "cart_id", { path: "/" })
        return
    }

    try {
        const countryCode = getCookie(event, "country_code") || null
        const guestCart = await createCartWithItems(event, regionId, countryCode, signedInCart.items ?? [], { cookie: "" })
        setCookie(event, "cart_id", guestCart.id, getCartCookieOptions(event))
    } catch (error: unknown) {
        console.error("Could not create a guest cart after logout", error)
        deleteCookie(event, "cart_id", { path: "/" })
    }
}

export default defineEventHandler(async (event) => {
    const cartId = getSessionCartId(event)
    // Read before the session ends, while the customer can still see their cart.
    const signedInCart = cartId ? ((await retrieveExpandedCart(event, cartId).catch(() => null)) as SignedInCart | null) : null

    try {
        const response = await fetchMedusaResponse(event, "/auth/session", {
            method: "DELETE"
        })

        await assertMedusaResponse(response, "Logout failed")
    } catch (error: unknown) {
        throw toUpstreamError(error, "Error during logout")
    }

    deleteCookie(event, "connect.sid", { path: "/", httpOnly: true, sameSite: "lax" })

    if (cartId) {
        await replaceCartForGuest(event, signedInCart)
    }

    return {
        success: true,
        message: "Logout successful"
    }
})
