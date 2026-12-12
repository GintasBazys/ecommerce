import type { ProductSearchSort } from "#server/utils/product-search"
import type { HttpTypes } from "@medusajs/types"

import { toUpstreamError } from "#server/utils/medusa-proxy"
import { fetchProductListing } from "#server/utils/product-listing"
import { parseIds, parsePositiveInteger, parsePriceFilter } from "#server/utils/query"
import { getRequiredRegionId } from "#server/utils/region"

// A category page's product listing (or the all-products page's, without a category_id), served from
// the product search index: filters, facet counts, price range, sort and paging come from the index,
// and only the requested page of products is loaded.

const DEFAULT_ORDER = "-created_at"
const MAX_LIMIT = 48

// The listing's sort values (see categorySortOptions in app/utils/categoryListing.ts) as index sorts.
const ORDER_TO_SORT: Record<string, ProductSearchSort> = {
    "-created_at": "newest",
    created_at: "oldest",
    title: "title_asc",
    "-title": "title_desc",
    price_asc: "price_asc",
    price_desc: "price_desc"
}

type ProductRelation = {
    id: string
    name?: string
    title?: string
    value?: string
}

type ProductWithRelations = Omit<HttpTypes.StoreProduct, "collection" | "type" | "tags" | "categories" | "variants"> & {
    collection?: ProductRelation | null
    type?: ProductRelation | null
    tags?: ProductRelation[]
    categories?: ProductRelation[]
    variants?: HttpTypes.StoreProductVariant[]
}

export default defineEventHandler(async (event) => {
    const query = getQuery(event)

    const regionId = getRequiredRegionId(query.region_id)
    const requestedOrder = query.order ? String(query.order) : DEFAULT_ORDER

    setHeader(event, "Cache-Control", "no-store")

    try {
        const { products, count, facets, priceRange } = await fetchProductListing<ProductWithRelations>(event, {
            q: "",
            regionId,
            countryCode: query.country_code ? String(query.country_code) : null,
            scopeCategoryId: query.category_id ? String(query.category_id) : null,
            sort: ORDER_TO_SORT[requestedOrder] ?? ORDER_TO_SORT[DEFAULT_ORDER]!,
            offset: parsePositiveInteger(query.offset, 0),
            limit: Math.min(Math.max(parsePositiveInteger(query.limit, 9), 1), MAX_LIMIT),
            suggest: false,
            categoryIds: parseIds(query.child_category_ids),
            collectionIds: parseIds(query.collection_ids),
            typeIds: parseIds(query.type_ids),
            tagIds: parseIds(query.tag_ids),
            inStockOnly: String(query.in_stock_only ?? "false") === "true",
            minPrice: parsePriceFilter(query.min_price),
            maxPrice: parsePriceFilter(query.max_price),
            extraFields: "+metadata,*collection,*type,*tags,*categories"
        })

        return { products, count, facets, priceRange }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to fetch category products")
    }
})
