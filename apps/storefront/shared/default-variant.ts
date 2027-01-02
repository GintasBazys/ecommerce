import { isVariantAvailable, type VariantAvailability } from "~~/shared/variant-availability"
import { isSalePrice, type VariantPrice } from "~~/shared/variant-price"

// The variant shown until the shopper picks one: an orderable one on sale if there is one (so sale listings show
// the saving), else any orderable one, else the first. The product card and the product page both use it, so the
// page opens on the price the card showed.
export function defaultVariant<T extends VariantAvailability & { calculated_price?: VariantPrice | null }>(variants: T[]): T | null {
    const orderable = variants.filter((variant) => isVariantAvailable(variant) && variant.calculated_price?.calculated_amount != null)

    return orderable.find(isSalePrice) ?? orderable[0] ?? variants[0] ?? null
}
