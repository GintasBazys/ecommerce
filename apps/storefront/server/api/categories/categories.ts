import type { ProductCategoryDTO } from "@medusajs/types"

import { customerError } from "#server/utils/errors"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    try {
        const { product_categories } = await fetchMedusaJson<{ product_categories: ProductCategoryDTO[] }>(
            event,
            "/store/product-categories?fields=*category_children,*products,*parent_category,*parent_category.parent_category,+product_category_image.url,+product_category_image.type"
        )

        if (!product_categories || product_categories.length === 0) {
            throw customerError(404, "api.catalog.noCategories")
        }

        setHeader(event, "Cache-Control", "no-store")

        return product_categories
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch categories")
    }
})
