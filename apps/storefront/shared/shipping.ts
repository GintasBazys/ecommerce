// Gift cards are delivered by email: the backend's seed-gift-cards script gives them a "Digital" shipping
// profile with a free shipping option of this type code. Medusa needs a shipping method for every profile
// in the cart, so checkout adds that option for gift cards next to the one the customer picks.
export const EMAIL_DELIVERY_CODE = "email-delivery"

type CartItemShipping = { is_giftcard?: boolean | null; requires_shipping?: boolean | null } | null | undefined

// What the cart's items need: a shipping method the customer picks (physical items) and/or email delivery.
export function getCartDeliveryNeeds(items: readonly CartItemShipping[] | null | undefined): { needsShipping: boolean; hasGiftCards: boolean } {
    const list = items ?? []

    return {
        needsShipping: list.some((item) => item && !item.is_giftcard && item.requires_shipping !== false),
        hasGiftCards: list.some((item) => Boolean(item?.is_giftcard))
    }
}

export function isEmailDeliveryOption(option: { type?: { code?: string | null } | null }): boolean {
    return option.type?.code === EMAIL_DELIVERY_CODE
}
