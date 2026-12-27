import type { BigNumberValue } from "@medusajs/types"

// Gift cards and store credit (backend loyalty plugin) reach carts and orders as credit lines that lower
// the total. The plugin marks each line with what it came from.
const GIFT_CARD_CREDIT_REFERENCE = "gift-card"
const STORE_CREDIT_REFERENCE = "store-credit"

type CreditLine = { reference?: string | null; amount?: BigNumberValue | null } | null
// A cart or order. Applied gift cards are only on carts, as CART_FIELDS (server/utils/cart.ts) requests them.
type WithCredits = {
    gift_cards?: ({ code?: string | null } | null)[] | null
    credit_lines?: CreditLine[] | null
    credit_line_total?: BigNumberValue | null
    total?: BigNumberValue | null
}

function sumCreditLines(target: WithCredits | null | undefined, reference: string): number {
    const total = (target?.credit_lines ?? []).reduce(
        (sum, line) => (line?.reference === reference ? sum + Number(line.amount || 0) : sum),
        0
    )
    return Math.max(0, total)
}

// The codes of the gift cards applied to a cart.
export function getGiftCardCodes(cart: WithCredits | null | undefined): string[] {
    return (cart?.gift_cards ?? []).flatMap((giftCard) => (giftCard?.code ? [giftCard.code] : []))
}

// What the customer's store credit takes off a cart's or order's total.
export function getStoreCreditTotal(target: WithCredits | null | undefined): number {
    return sumCreditLines(target, STORE_CREDIT_REFERENCE)
}

// labelKey is the row's message key in i18n/locales/*.json.
export type CreditRow = { labelKey: "cart.credits.giftCards" | "cart.credits.storeCredit"; amount: number }

// What gift cards and store credit take off a cart's or order's total, as summary rows: only the ones
// that paid something, gift cards first.
export function getCreditRows(target: WithCredits | null | undefined): CreditRow[] {
    const rows: CreditRow[] = [
        { labelKey: "cart.credits.giftCards", amount: sumCreditLines(target, GIFT_CARD_CREDIT_REFERENCE) },
        { labelKey: "cart.credits.storeCredit", amount: getStoreCreditTotal(target) }
    ]
    return rows.filter((row) => row.amount > 0)
}

// What refunds took off an order's total. Medusa also records most refunds as credit lines, marked with the refund's
// reason or "payment_collection" (as src/lib/credit-lines.ts in the backend).
export function getRefundCreditTotal(order: WithCredits | null | undefined): number {
    return (order?.credit_lines ?? []).reduce(
        (sum, line) =>
            line?.reference === GIFT_CARD_CREDIT_REFERENCE || line?.reference === STORE_CREDIT_REFERENCE ? sum : sum + Number(line?.amount || 0),
        0
    )
}

// Gift cards or store credit pay for the whole cart, so it is completed without a card payment. Medusa
// completes a cart with no payment session when credit lines bring its total to zero.
export function isCartPaidByCredit(target: WithCredits | null | undefined): boolean {
    return Number(target?.credit_line_total ?? 0) > 0 && Number(target?.total ?? 0) <= 0
}
