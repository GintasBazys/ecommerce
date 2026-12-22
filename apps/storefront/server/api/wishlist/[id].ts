import { genericError, serverFailure } from "#server/utils/errors"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { requireMedusaId } from "#server/utils/request"

type MedusaWishlistMutationResponse = {
    wishlist_item?: unknown
}

export default defineEventHandler(async (event) => {
    // Wishlist items (src/modules/wishlist) have no id prefix.
    const wishlistItemId = requireMedusaId(getRouterParam(event, "id"))

    if (event.method !== "DELETE") {
        throw genericError(405)
    }

    try {
        const payload = await fetchMedusaJson<MedusaWishlistMutationResponse>(event, `/store/wishlists/${wishlistItemId}`, {
            method: "DELETE"
        })

        if (!payload.wishlist_item) {
            throw serverFailure(500, "Medusa did not return the deleted wishlist item")
        }

        return {
            success: true,
            wishlist_item: payload.wishlist_item
        }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to remove wishlist item")
    }
})
