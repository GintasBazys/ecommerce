import type { ShippingOption } from "@/types/interfaces"
import type { ComputedRef, ShallowRef } from "vue"
import type { CheckoutCart } from "~/types/checkout"
import type { CartDelivery } from "~~/shared/shipping"

import { formatPrice } from "@/utils/formatPrice"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { planCartDelivery } from "~~/shared/shipping"

type CartStore = ReturnType<typeof useCartStore>
type ShippingOptionsPayload = ShippingOption[] | { shipping_options?: ShippingOption[] }

// The delivery options at checkout and the customer's choice of them.
export function useCheckoutDelivery(options: {
    cartStore: CartStore
    checkoutCart: ComputedRef<CheckoutCart | null>
    addressCompleted: ComputedRef<boolean>
    currencyCode: ComputedRef<string>
    errorMessage: ShallowRef<string | null>
}) {
    const { $api } = useNuxtApp()
    const { t } = useNuxtApp().$i18n
    const { apiErrorMessage } = useApiErrorMessage()
    const isLoading = shallowRef<boolean>(true)
    // Every option for the cart's address, email delivery for gift cards included (shared/shipping.ts).
    const loadedOptions = shallowRef<ShippingOption[]>([])
    const selectedOptionId = shallowRef<string | null>(null)
    const plan = computed<CartDelivery<ShippingOption>>(() => planCartDelivery(options.checkoutCart.value?.items, loadedOptions.value, selectedOptionId.value))
    const choosableOptions = computed<ShippingOption[]>(() => plan.value.choosableOptions)
    const emailDeliveryLabel = computed<string | null>(() => (plan.value.emailDeliveryOption ? getOptionLabel(plan.value.emailDeliveryOption) : null))
    const isEmailDeliveryMissing = computed<boolean>(() => plan.value.isEmailDeliveryMissing)
    const isReady = computed<boolean>(() => plan.value.isReady)
    const optionIds = computed<string[]>(() => plan.value.optionIds)
    // What decides which options there are: another address can have others.
    const context = computed<string>(() => {
        const address = options.checkoutCart.value?.shipping_address
        return [options.checkoutCart.value?.id, address?.country_code, address?.province, address?.city, address?.postal_code].join("|")
    })

    // The newest load, kept once it succeeds so the same address is not asked for again.
    let currentLoad: { context: string; request: Promise<void> } | null = null

    function getOptionLabel(option: ShippingOption): string {
        const amount = option.calculated_price ? option.calculated_price.calculated_amount : (option.prices[0]?.amount ?? null)

        return `${option.name} - ${amount != null ? formatPrice(amount, options.currencyCode.value) : t("checkout.payment.free")}`
    }

    async function load(): Promise<void> {
        const cartId = options.checkoutCart.value?.id

        if (!cartId || !options.addressCompleted.value) {
            return
        }

        if (currentLoad?.context !== context.value) {
            isLoading.value = true
            currentLoad = { context: context.value, request: fetchOptions(cartId, context.value) }
        }

        await currentLoad.request
    }

    async function fetchOptions(cartId: string, loadContext: string): Promise<void> {
        let nextOptions: ShippingOption[] | null = null

        try {
            const data = await $api<ShippingOptionsPayload>("/api/orders/shipping-options", {
                method: "POST",
                credentials: "include",
                body: { cart_id: cartId }
            })
            nextOptions = Array.isArray(data) ? data : (data.shipping_options ?? [])
        } catch (error) {
            console.error("Failed to load shipping options:", error)
            options.errorMessage.value = apiErrorMessage(error, t("checkout.payment.deliveryFailed"))
        }

        // A newer load, or a reset, took over.
        if (currentLoad?.context !== loadContext) {
            return
        }

        isLoading.value = false

        if (nextOptions && context.value === loadContext) {
            loadedOptions.value = nextOptions
            keepOrRestoreChoice()
        } else {
            currentLoad = null
        }
    }

    // Keeps the choice when it is still offered, or takes the one already on the cart from an earlier visit.
    function keepOrRestoreChoice(): void {
        const choosableIds = new Set(choosableOptions.value.map((option) => option.id))

        if (!selectedOptionId.value || !choosableIds.has(selectedOptionId.value)) {
            const cartMethods = options.checkoutCart.value?.shipping_methods ?? []
            selectedOptionId.value = cartMethods.find((method) => method.shipping_option_id && choosableIds.has(method.shipping_option_id))?.shipping_option_id ?? null
        }
    }

    // Puts the chosen options on the cart. What is missing is read from the cart itself, because Medusa takes off a
    // method that a new address or other items no longer allow.
    async function sync(): Promise<void> {
        const currentCart = options.checkoutCart.value

        if (!currentCart?.id || !isReady.value) {
            return
        }

        // A new method replaces the cart's method on the same shipping profile only, so the picked
        // option and email delivery sit side by side. Options already on the cart are not sent again.
        const appliedIds = new Set((currentCart.shipping_methods ?? []).map((method) => method.shipping_option_id))
        const missingIds = optionIds.value.filter((id) => !appliedIds.has(id))

        if (!missingIds.length) {
            return
        }

        for (const optionId of missingIds) {
            await $api("/api/orders/shipping-methods", {
                method: "POST",
                credentials: "include",
                body: { cart_id: currentCart.id, option_id: optionId }
            })
        }

        await options.cartStore.loadCart()
    }

    function reset(): void {
        currentLoad = null
        loadedOptions.value = []
        selectedOptionId.value = null
    }

    return { isLoading, choosableOptions, selectedOptionId, emailDeliveryLabel, isEmailDeliveryMissing, isReady, optionIds, getOptionLabel, load, sync, reset }
}

export type CheckoutDelivery = ReturnType<typeof useCheckoutDelivery>
