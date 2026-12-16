import type { ProductCategoryDTO } from "@medusajs/types"

import { customerError } from "#server/utils/errors"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    const handle = event.context.params?.handle

    if (!handle) {
        throw customerError(400, "api.catalog.categoryNotFound")
    }

    try {
        const data = await fetchMedusaJson<{ product_categories: ProductCategoryDTO[] }>(
            event,
            `/store/product-categories?handle=${encodeURIComponent(handle)}&fields=*category_children,*products,+product_category_image.url,+product_category_image.type`
        )

        const category = data.product_categories?.[0]

        if (!category) {
            throw customerError(404, "api.catalog.categoryNotFound")
        }

        setHeader(event, "Cache-Control", "no-store")

        return category
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch category")
    }
})
