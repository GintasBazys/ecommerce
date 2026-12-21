// The price fields the storefront reads from a variant's calculated_price: useProductPrice on the client,
// and the price sort and range in server/utils/products.ts, which also read the original price's tax.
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
