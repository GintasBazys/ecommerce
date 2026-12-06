import type { ProductDTO } from "@medusajs/types"

// Sort orders the backend's /store/products/on-sale route accepts. The storefront always sends one.
export const ON_SALE_SORTS = ["newest", "discount", "price_asc", "price_desc"] as const

export type OnSaleSort = (typeof ON_SALE_SORTS)[number]

export const ON_SALE_SORT_OPTIONS: { value: OnSaleSort; text: string }[] = [
    { value: "discount", text: "Biggest discount" },
    { value: "newest", text: "Newest" },
    { value: "price_asc", text: "Price: low to high" },
    { value: "price_desc", text: "Price: high to low" }
]

export const DEFAULT_ON_SALE_SORT: OnSaleSort = "discount"

export function parseOnSaleSort(value: unknown): OnSaleSort {
    const sort = Array.isArray(value) ? value[0] : value
    return ON_SALE_SORTS.includes(sort as OnSaleSort) ? (sort as OnSaleSort) : DEFAULT_ON_SALE_SORT
}

export type OnSaleProductsResponse = {
    products: ProductDTO[]
    count: number
    max_discount_percent: number
}
