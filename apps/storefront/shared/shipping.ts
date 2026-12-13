// Gift cards are delivered by email: the backend's seed-gift-cards script gives them a "Digital" shipping
// profile with a free shipping option of this type code. Medusa needs a shipping method for every profile
// in the cart, so checkout adds that option for gift cards next to the one the customer picks.
export const EMAIL_DELIVERY_CODE = "email-delivery"

type CartItemShipping = { is_giftcard?: boolean | null; requires_shipping?: boolean | null } | null | undefined
type DeliveryOption = { id: string; type?: { code?: string | null } | null }

export type CartDelivery<T extends DeliveryOption> = {
    // The options the customer picks from: none when nothing in the cart ships.
    choosableOptions: T[]
    // Added for gift cards without the customer picking it.
    emailDeliveryOption: T | null
    // The cart has gift cards but the address has no email delivery option.
    isEmailDeliveryMissing: boolean
    // Every shipping method the cart needs is chosen: the picked one for items to ship, email for gift cards.
    isReady: boolean
    // The options to put on the cart as shipping methods.
    optionIds: string[]
}

function isEmailDeliveryOption(option: DeliveryOption): boolean {
    return option.type?.code === EMAIL_DELIVERY_CODE
}

// Splits the options for the cart's address into the ones the customer picks (for items to ship) and email
// delivery (for gift cards), and works out which shipping methods the cart needs.
export function planCartDelivery<T extends DeliveryOption>(
    items: readonly CartItemShipping[] | null | undefined,
    loadedOptions: readonly T[],
    selectedOptionId: string | null
): CartDelivery<T> {
    const list = items ?? []
    const needsShipping = list.some((item) => item && !item.is_giftcard && item.requires_shipping !== false)
    const hasGiftCards = list.some((item) => Boolean(item?.is_giftcard))
    const pickedOptionId = needsShipping ? selectedOptionId : null
    const emailDeliveryOption = hasGiftCards ? (loadedOptions.find(isEmailDeliveryOption) ?? null) : null

    return {
        choosableOptions: needsShipping ? loadedOptions.filter((option) => !isEmailDeliveryOption(option)) : [],
        emailDeliveryOption,
        isEmailDeliveryMissing: hasGiftCards && loadedOptions.length > 0 && !emailDeliveryOption,
        isReady: (!needsShipping || Boolean(pickedOptionId)) && (!hasGiftCards || Boolean(emailDeliveryOption)),
        optionIds: [pickedOptionId, emailDeliveryOption?.id ?? null].filter((id): id is string => Boolean(id))
    }
}
