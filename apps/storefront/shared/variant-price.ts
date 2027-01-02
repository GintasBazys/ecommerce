// The price fields the storefront reads from a variant's calculated_price.
export type VariantPrice = {
    calculated_amount?: number | null
    calculated_amount_with_tax?: number | null
    calculated_amount_without_tax?: number | null
    original_amount?: number | null
    original_amount_with_tax?: number | null
    original_amount_without_tax?: number | null
    currency_code?: string | null
    is_calculated_price_tax_inclusive?: boolean | null
    is_original_price_tax_inclusive?: boolean | null
    // Only a "sale" price list makes an offer (isSalePrice).
    calculated_price?: { price_list_type?: string | null } | null
}

// What the shopper pays, tax included. A price entered without tax has it added for the region.
export function shownAmount(price: VariantPrice | null | undefined): number | null {
    const amount = price?.calculated_amount ?? null

    return price?.is_calculated_price_tax_inclusive ? amount : (price?.calculated_amount_with_tax ?? amount)
}

// The price before the offer, on the same terms as shownAmount, so the two can be compared.
export function shownOriginalAmount(price: VariantPrice | null | undefined): number | null {
    const amount = price?.original_amount ?? null

    return price?.is_original_price_tax_inclusive ? amount : (price?.original_amount_with_tax ?? amount)
}

// Only prices from a "sale" price list that are below the original count as offers; other price lists are
// regular prices. The backend's getSaleSummary (apps/backend/src/lib/on-sale.ts) applies the same rule before tax.
export function isSalePrice(variant: { calculated_price?: VariantPrice | null } | null | undefined): boolean {
    const price = variant?.calculated_price
    const calculated = shownAmount(price) ?? 0
    const original = shownOriginalAmount(price) ?? 0

    return price?.calculated_price?.price_list_type === "sale" && calculated > 0 && original > calculated
}
