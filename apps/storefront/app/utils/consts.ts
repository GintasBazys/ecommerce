export const LIMIT = 8
export const PRODUCT_URL_HANDLE = "/product"
export const CATEGORY_HANDLE = "/category"
export const ALL_PRODUCTS_SLUG = "all-products"
export const ALL_PRODUCTS_URL_HANDLE = `${CATEGORY_HANDLE}/${ALL_PRODUCTS_SLUG}`

export function categoryPagePath(handle: string): string {
    return `${CATEGORY_HANDLE}/${handle}`
}

export function productPagePath(handle: string): string {
    return `${PRODUCT_URL_HANDLE}/${handle}`
}
export const DEFAULT_CURENCY = "EUR"
export const STRIPE_PAYMENT_PROVIDER = "pp_stripe_stripe"
