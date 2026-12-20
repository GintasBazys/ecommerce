import type { ProductCategoryDTO } from "@medusajs/types"
import type { H3Event } from "h3"

import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { definePublicCachedFunction } from "#server/utils/public-cache"

type NavigationCategory = {
    id: string
    handle: string
    name: string
    imageUrl: string | null
    parentId: string | null
}

type CategoryImage = {
    url?: string | null
    type?: string | null
}

type NavigationCategoryResponse = ProductCategoryDTO & {
    product_category_image?: CategoryImage[] | null
}

function getCategoryImageUrl(category: NavigationCategoryResponse): string | null {
    const images = Array.isArray(category.product_category_image) ? category.product_category_image : []
    return images.find((image) => image.type === "thumbnail")?.url || images.find((image) => image.url)?.url || null
}

const PAGE_SIZE = 100
const FIELDS = "id,name,handle,rank,parent_category_id,+product_category_image.url,+product_category_image.type"

// Every category, page by page: Medusa sends 50 at most unless asked for more.
async function fetchAllCategories(event: H3Event): Promise<NavigationCategoryResponse[]> {
    const categories: NavigationCategoryResponse[] = []

    for (let offset = 0; ; offset += PAGE_SIZE) {
        const { product_categories = [], count = 0 } = await fetchMedusaJson<{ product_categories?: NavigationCategoryResponse[]; count?: number }>(
            event,
            `/store/product-categories?fields=${FIELDS}&limit=${PAGE_SIZE}&offset=${offset}`,
            { cookie: "" }
        )
        categories.push(...product_categories)

        if (product_categories.length < PAGE_SIZE || categories.length >= count) {
            return categories
        }
    }
}

// Every page's header, the home page's category tiles and a category page's parent and subcategory links
// render these, so they are cached per language.
const fetchNavigationCategories = definePublicCachedFunction("navigation-categories", async (event: H3Event) => {
    const categories = await fetchAllCategories(event)

    return categories.map<NavigationCategory>((category) => ({
        id: category.id,
        handle: category.handle || "",
        name: category.name || "",
        imageUrl: getCategoryImageUrl(category),
        parentId: category.parent_category_id || null
    }))
})

export default defineEventHandler(async (event) => {
    setHeader(event, "Cache-Control", "no-store")

    try {
        return await fetchNavigationCategories(event)
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to fetch navigation categories")
    }
})
