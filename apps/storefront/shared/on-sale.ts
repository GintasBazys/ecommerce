import type { ProductCardProduct } from "~~/shared/product-card"

// Sort orders the backend's /store/products/on-sale route accepts. The storefront always sends one.
const ON_SALE_SORTS = ["newest", "discount", "price_asc", "price_desc"] as const

export type OnSaleSort = (typeof ON_SALE_SORTS)[number]

// labelKey is a message key in i18n/locales/*.json.
export const ON_SALE_SORT_OPTIONS: { value: OnSaleSort; labelKey: string }[] = [
    { value: "discount", labelKey: "listing.sort.discount" },
    { value: "newest", labelKey: "listing.sort.newest" },
    { value: "price_asc", labelKey: "listing.sort.priceAsc" },
    { value: "price_desc", labelKey: "listing.sort.priceDesc" }
]

export const DEFAULT_ON_SALE_SORT: OnSaleSort = "discount"

export function parseOnSaleSort(value: unknown): OnSaleSort {
    const sort = Array.isArray(value) ? value[0] : value
    return ON_SALE_SORTS.includes(sort as OnSaleSort) ? (sort as OnSaleSort) : DEFAULT_ON_SALE_SORT
}

// /api/products/on-sale; Medusa's /store/products/on-sale sends the same with whole products.
export type OnSaleProductsResponse<Product = ProductCardProduct> = {
    products: Product[]
    count: number
    max_discount_percent: number
}
