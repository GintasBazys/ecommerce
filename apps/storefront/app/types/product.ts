import type { ProductDTO } from "@medusajs/types"

export type ProductListResponse = {
    products?: ProductDTO[]
    count?: number
    productLimit?: number
    productOffset?: number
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

