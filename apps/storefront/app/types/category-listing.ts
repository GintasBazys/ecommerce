import type { ProductDTO } from "@medusajs/types"

export type CategoryImage = {
    type?: string
    url?: string
}

export type CategoryLink = {
    id: string
    label: string
    to: string
}

export type FacetItem = {
    id: string
    label: string
    count: number
}

export type CategoryProduct = ProductDTO & {
    collection?: { id: string; title?: string } | null
    type?: { id: string; value?: string } | null
    tags?: { id: string; value?: string }[]
    categories?: { id: string; name?: string; parent_category_id?: string | null }[]
}

export type CategoryProductsFacets = {
    categories: FacetItem[]
    collections: FacetItem[]
    types: FacetItem[]
    tags: FacetItem[]
}

export type CategoryPriceRange = {
    min: number | null
    max: number | null
    currencyCode: string | null
}

// A price range known to have both ends, as the price filter needs it.
export type CategoryPriceBounds = {
    min: number
    max: number
    currencyCode: string
}

export type CategoryProductsResponse = {
    products: CategoryProduct[]
    count: number
    facets: CategoryProductsFacets
    priceRange: CategoryPriceRange
}

export type CategorySortOption = {
    text: string
    value: string
}

// One applied filter, shown as a removable chip: a selected id from a list filter, or the price or stock filter.
export type ActiveCategoryFilterChip =
    | { id: string; label: string; kind: "list"; filter: "childCategoryIds" | "collectionIds" | "typeIds" | "tagIds"; value: string }
    | { id: string; label: string; kind: "price" | "stock" }
