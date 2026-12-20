import type { ProductCardProduct } from "~~/shared/product-card"
import type { ProductListingResponse } from "~~/shared/product-listing"

export type { FacetItem, ListingFacets } from "~~/shared/product-listing"

export type CategoryImage = {
    type?: string
    url?: string
}

export type CategoryLink = {
    id: string
    label: string
    to: string
    imageUrl?: string | null
}

// The price filter's chosen ends; either may be open.
export type CategoryPriceSelection = {
    min: number | null
    max: number | null
}

// A price range known to have both ends, as the price filter needs it.
export type CategoryPriceBounds = {
    min: number
    max: number
    currencyCode: string
}

export type CategoryProductsResponse = ProductListingResponse<ProductCardProduct>

export type CategorySortOption = {
    // A message key; ListingToolbar shows it in the page's language.
    labelKey: string
    value: string
}

// One applied filter, shown as a removable chip: a selected id from a list filter, or the price or stock filter.
export type ActiveCategoryFilterChip =
    | { id: string; label: string; kind: "list"; filter: "childCategoryIds" | "collectionIds" | "typeIds" | "tagIds"; value: string }
    | { id: string; label: string; kind: "price" | "stock" }
