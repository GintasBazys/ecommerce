import { serverFailure } from "#server/utils/errors"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

type MedusaWishlistMutationResponse = {
    wishlist_item?: unknown
}

export default defineEventHandler(async (event) => {
    const wishlistItemId = getRouterParam(event, "id")

    if (!wishlistItemId) {
        throw createError({ statusCode: 400, statusMessage: API_ERROR_MESSAGES.generic })
    }

    if (event.method !== "DELETE") {
        throw createError({ statusCode: 405, statusMessage: API_ERROR_MESSAGES.generic })
    }

    try {
        const payload = await fetchMedusaJson<MedusaWishlistMutationResponse>(event, `/store/wishlists/${wishlistItemId}`, {
            method: "DELETE"
        })

        if (!payload.wishlist_item) {
            throw serverFailure("Medusa did not return the deleted wishlist item", undefined, 500)
        }

        return {
            success: true,
            wishlist_item: payload.wishlist_item
        }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to remove wishlist item")
    }
})
