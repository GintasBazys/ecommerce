import { pageLanguage } from "~/utils/pageLanguage"
import { ALL_PRODUCTS_HANDLES, handleForLanguage } from "~~/shared/localized-handles"

export const LIMIT = 8
export const PRODUCT_URL_HANDLE = "/product"
export const CATEGORY_HANDLE = "/category"
export function categoryPagePath(handle: string): string {
    return `${CATEGORY_HANDLE}/${handle}`
}

// The all-products listing in the page's language, for NuxtLinkLocale: "/category/all-products", or
// "/category/visos-prekes" on a Lithuanian page (which NuxtLinkLocale makes /lt/kategorija/visos-prekes).
export function allProductsPath(): string {
    return categoryPagePath(handleForLanguage(ALL_PRODUCTS_HANDLES, pageLanguage()) ?? "all-products")
}

export function productPagePath(handle: string): string {
    return `${PRODUCT_URL_HANDLE}/${handle}`
}
export const DEFAULT_CURENCY = "EUR"
export const STRIPE_PAYMENT_PROVIDER = "pp_stripe_stripe"
