import type { BigNumberValue } from "@medusajs/types"
import type { CartWithGiftCards } from "~/types/checkout"

// Gift cards and store credit (backend loyalty plugin) reach carts and orders as credit lines that lower
// the total. The plugin marks each line with what it came from.
export const GIFT_CARD_CREDIT_REFERENCE = "gift-card"
export const STORE_CREDIT_REFERENCE = "store-credit"

type CreditLine = { reference?: string | null; amount?: BigNumberValue | null } | null
type WithCreditLines = { credit_lines?: CreditLine[] | null; credit_line_total?: BigNumberValue | null; total?: BigNumberValue | null }

function sumCreditLines(target: WithCreditLines | null | undefined, reference: string): number {
    const total = (target?.credit_lines ?? []).reduce(
        (sum, line) => (line?.reference === reference ? sum + Number(line.amount || 0) : sum),
        0
    )
    return Math.max(0, total)
}

// The codes of the gift cards applied to a cart.
export function getGiftCardCodes(cart: CartWithGiftCards | null | undefined): string[] {
    return (cart?.gift_cards ?? []).flatMap((giftCard) => (giftCard?.code ? [giftCard.code] : []))
}

// What gift cards take off a cart's or order's total.
export function getGiftCardTotal(target: WithCreditLines | null | undefined): number {
    return sumCreditLines(target, GIFT_CARD_CREDIT_REFERENCE)
}

// What the customer's store credit takes off a cart's or order's total.
export function getStoreCreditTotal(target: WithCreditLines | null | undefined): number {
    return sumCreditLines(target, STORE_CREDIT_REFERENCE)
}

// Gift cards or store credit pay for the whole cart, so it is completed without a card payment. Medusa
// completes a cart with no payment session when credit lines bring its total to zero.
export function isCartPaidByCredit(target: WithCreditLines | null | undefined): boolean {
    return Number(target?.credit_line_total ?? 0) > 0 && Number(target?.total ?? 0) <= 0
}
