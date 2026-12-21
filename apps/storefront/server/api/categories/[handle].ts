import type { ProductCategoryDTO } from "@medusajs/types"

import { customerError } from "#server/utils/errors"
import { resolveLocalizedHandle } from "#server/utils/localized-handles"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"

// What the category page reads; its parent and subcategories come from the navigation categories.
const CATEGORY_FIELDS = "id,name,handle,description,parent_category_id,+product_category_image.url,+product_category_image.type"

// One category by its handle in any language, with its handle in every language (useLocalizedRouteSlug).
export default defineEventHandler(async (event) => {
    const handle = event.context.params?.handle

    if (!handle) {
        throw customerError(400, "api.catalog.categoryNotFound")
    }

    try {
        const resolved = await resolveLocalizedHandle(event, "product_category", handle)

        if (!resolved) {
            throw customerError(404, "api.catalog.categoryNotFound")
        }

        const data = await fetchMedusaJson<{ product_categories: ProductCategoryDTO[] }>(
            event,
            `/store/product-categories?handle=${encodeURIComponent(resolved.ownHandle)}&fields=${CATEGORY_FIELDS}`
        )

        const category = data.product_categories?.[0]

        if (!category) {
            throw customerError(404, "api.catalog.categoryNotFound")
        }

        setHeader(event, "Cache-Control", "no-store")

        return { ...category, handles: resolved.handles }
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch category")
    }
})
