import type { H3Event } from "h3"

import { customerError, genericError, serverFailure } from "#server/utils/errors"
import { assertMedusaResponse, fetchMedusaJson, fetchMedusaResponse, safeJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

type MedusaWishlistItem = {
    id: string
    customer_id: string
    product_id: string
    created_at?: string
    updated_at?: string
}

type MedusaWishlistResponse = {
    wishlist?: {
        customer_id?: string
        items?: MedusaWishlistItem[]
    }
}

type MedusaWishlistMutationResponse = {
    wishlist_item?: MedusaWishlistItem
}

function getRequiredString(value: unknown): string {
    const text = typeof value === "string" ? value.trim() : ""

    if (!text) {
        throw genericError(400)
    }

    return text
}

// Which products are saved, without the products: every page asks this, for the hearts and the count. The wishlist page
// loads the products it shows from /api/products/products.
async function handleGetWishlist(event: H3Event) {
    const response = await fetchMedusaResponse(event, "/store/wishlists", {
        method: "GET"
    })

    if (response.status === 401) {
        throw customerError(401, API_ERROR_MESSAGES.signInRequired)
    }

    await assertMedusaResponse(response)

    const payload = await safeJson<MedusaWishlistResponse>(response)

    return {
        success: true,
        wishlist: {
            customer_id: payload?.wishlist?.customer_id,
            items: payload?.wishlist?.items ?? []
        }
    }
}

async function handleAddWishlistItem(event: H3Event) {
    const body = await readBody<{ product_id?: string }>(event)
    const productId = getRequiredString(body?.product_id)

    const payload = await fetchMedusaJson<MedusaWishlistMutationResponse>(event, "/store/wishlists", {
        method: "POST",
        body: JSON.stringify({ product_id: productId })
    })

    if (!payload.wishlist_item) {
        throw serverFailure(500, "Medusa did not return the created wishlist item")
    }

    return {
        success: true,
        wishlist_item: payload.wishlist_item
    }
}

export default defineEventHandler(async (event) => {
    try {
        if (event.method === "GET") {
            return await handleGetWishlist(event)
        }

        if (event.method === "POST") {
            return await handleAddWishlistItem(event)
        }

        throw genericError(405)
    } catch (error: unknown) {
        throw toUpstreamError(error, "Wishlist request failed")
    }
})
