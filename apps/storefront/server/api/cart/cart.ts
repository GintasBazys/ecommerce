import { CART_FIELDS, createCartWithItems, getCartCookieOptions, getSessionCartId, retrieveExpandedCart, syncCartContext } from "#server/utils/cart"
import { fetchMedusaResponse, toUpstreamError } from "#server/utils/medusa-proxy"
import { getRequiredRegionId } from "#server/utils/region"

export default defineEventHandler(async (event) => {
    const query = getQuery(event)

    const regionId = getRequiredRegionId(query.region_id)

    const forceNew = query.force_new === "1"
    const cartId = forceNew ? null : getSessionCartId(event)
    const countryCode = getCookie(event, "country_code") || null

    const cookieOptions = getCartCookieOptions(event)

    try {
        if (!cartId) {
            const cart = await createCartWithItems(event, regionId, countryCode, [])
            setCookie(event, "cart_id", cart.id, cookieOptions)

            return { cart, regionId }
        }

        const existingCartResponse = await fetchMedusaResponse(event, `/store/carts/${cartId}?fields=${encodeURIComponent(CART_FIELDS)}`, {
            method: "GET"
        })

        if (!existingCartResponse.ok) {
            setCookie(event, "cart_id", "", { ...cookieOptions, maxAge: 0 })
            const cart = await createCartWithItems(event, regionId, countryCode, [])
            setCookie(event, "cart_id", cart.id, cookieOptions)
            return { cart, regionId }
        }

        const cart = await retrieveExpandedCart(event, cartId)
        return { cart: await syncCartContext(event, cart, countryCode), regionId }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to load cart")
    }
})
