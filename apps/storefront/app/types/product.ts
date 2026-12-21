import type { ProductDTO } from "@medusajs/types"
import type { LocalizedHandles } from "~~/shared/localized-handles"
import type { ProductCardProduct } from "~~/shared/product-card"

// /api/products/products: product cards (shared/product-card.ts).
export type ProductListResponse = {
    products?: ProductCardProduct[]
    count?: number
    productLimit?: number
    productOffset?: number
}

// /api/products/product: the product page's product, null when no product has the handle, and its handle in
// every language.
export type ProductPageResponse = {
    product: ProductDTO | null
    handles?: LocalizedHandles
}

export type ProductCategorySummary = {
    id: string
    name?: string | null
    handle?: string | null
}

export type ProductGalleryImage = {
    id: string
    src: string
}

export type ProductTag = {
    id?: string | null
    value?: string | null
}


export type ProductReviewForm = {
    title: string
    content: string
    rating: number
    firstName: string
    lastName: string
    productId: string
}

