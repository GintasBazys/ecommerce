import type { AddressDTO, OrderDTO } from "@medusajs/types"
import type { JwtPayload } from "jwt-decode"
import type { ProductCardProduct } from "~~/shared/product-card"
import type { ProductListingPage } from "~~/shared/product-listing"
import type { SearchSuggestion } from "~~/shared/search-suggestion"

export interface CustomJwtPayload extends JwtPayload {
    auth_identity_id: string
    actor_id?: string
}

interface Price {
    amount: number
    currency_code: string
}

export interface ShippingOption {
    id: string
    name: string
    calculated_price?: { calculated_amount: number }
    prices: Price[]
    // "email-delivery" for gift cards (shared/shipping.ts).
    type?: { code?: string | null } | null
}

// /api/search: one page of ranked products, with facets and the price span of the matches. With `suggest`, the
// products are search suggestions, and the server leaves facets and priceRange empty.
export type SearchSuggestionsResponse = ProductListingPage<SearchSuggestion>
export type SearchResponse = ProductListingPage<ProductCardProduct>

export type Review = {
    id: string
    rating: number
    title: string
    first_name: string
    last_name: string
    content: string
    created_at: string
}

export type ReviewApiResponse = {
    reviews: Review[]
    // Totals across every review of the product, not only the page returned.
    count?: number
    average_rating?: number
}

export interface NavLink {
    label: string
    to: string
    icon?: string
}

export interface OrdersResponse {
    orders: OrderDTO[]
    total: number
}

export interface Customer {
    company_name: string
    first_name: string
    last_name: string
    phone: string
}

export interface Address extends AddressDTO {
    first_name: string
    last_name: string
}
