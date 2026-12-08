import type { CartLineItemDTO } from "@medusajs/types"
import type { PricedCartLineItem } from "~/types/checkout"

export type CartLineAmounts = {
    amountWithTax: number
    amountWithoutTax: number
}

// A cart line's total with and without tax for `quantity` units. The per-unit amounts come from the saved line,
// so the cart can show the total for a quantity that is still being saved.
export function getCartLineAmounts(item: CartLineItemDTO, quantity: number = Number(item.quantity)): CartLineAmounts {
    const pricedItem = item as PricedCartLineItem
    const savedQuantity = Math.max(Number(item.quantity) || 1, 1)
    const units = Math.max(quantity, 1)

    const unitWithTax = pricedItem.total != null ? Number(pricedItem.total) / savedQuantity : Number(pricedItem.unit_price ?? 0)
    const unitWithoutTax =
        pricedItem.subtotal != null ? Number(pricedItem.subtotal) / savedQuantity : unitWithTax - Number(pricedItem.tax_total ?? 0) / savedQuantity

    return { amountWithTax: unitWithTax * units, amountWithoutTax: unitWithoutTax * units }
}
