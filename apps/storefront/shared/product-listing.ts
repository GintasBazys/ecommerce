import type { ProductDTO } from "@medusajs/types"

// The product listing contract: what /api/search and /api/products/category-products return
// (server/utils/product-listing.ts) and the search and category pages render.

export type FacetItem = {
    id: string
    label: string
    count: number
}

export type ListingFacets = {
    categories: FacetItem[]
    collections: FacetItem[]
    types: FacetItem[]
    tags: FacetItem[]
}

// The shown (tax-inclusive) price span of the matches, with every filter but price applied.
export type ListingPriceRange = {
    min: number | null
    max: number | null
    currencyCode: string | null
}

export type ProductListingResponse<Product = ProductDTO> = {
    products: Product[]
    count: number
    facets: ListingFacets
    priceRange: ListingPriceRange
}

// One page of a listing with where it starts and its size, as /api/search returns it.
export type ProductListingPage<Product = ProductDTO> = ProductListingResponse<Product> & {
    offset: number
    limit: number
}
