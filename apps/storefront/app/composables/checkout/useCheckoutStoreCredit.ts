import type { ComputedRef, Ref } from "vue"
import type { CheckoutCart } from "~/types/checkout"

import { formatPrice } from "@/utils/formatPrice"
import { getStoreCreditTotal } from "~/utils/cartCredits"

type CartStore = ReturnType<typeof useCartStore>

// Store credit at checkout (backend loyalty plugin), for signed-in customers with a balance in the cart's
// currency. The balance is the account's, which goes down only when an order is placed.
export function useCheckoutStoreCredit(options: {
    cartStore: CartStore
    checkoutCart: ComputedRef<CheckoutCart | null>
    currencyCode: ComputedRef<string>
    isAuthenticated: Ref<boolean>
}) {
    const { $api } = useNuxtApp()
    const balance = shallowRef<number>(0)
    const useStoreCredit = shallowRef<boolean>(false)
    const appliedStoreCredit = computed<number>(() => getStoreCreditTotal(options.checkoutCart.value))
    const isCreditWanted = computed<boolean>(() => useStoreCredit.value && balance.value > 0)
    // The balance offered at the payment step, when there is some.
    const balanceLabel = computed<string | null>(() => (balance.value > 0 ? formatPrice(balance.value, options.currencyCode.value) : null))
    let loadedCurrency = ""
    let lastSyncBasis = ""

    async function load(): Promise<void> {
        const currency = options.currencyCode.value.toLowerCase()

        if (!options.isAuthenticated.value) {
            balance.value = 0
            loadedCurrency = ""
            return
        }

        if (currency === loadedCurrency) {
            return
        }

        try {
            const data = await $api<{ balance: number }>("/api/account/store-credit", {
                credentials: "include",
                query: { currency_code: currency }
            })
            balance.value = data.balance
            loadedCurrency = currency
            // Store credit already on the cart, from an earlier visit, stays chosen.
            useStoreCredit.value = appliedStoreCredit.value > 0
        } catch (error) {
            console.error("Failed to load store credit:", error)
            balance.value = 0
        }
    }

    // What the credit on the cart was worked out from. Applying credit lowers the total and raises the credit total by
    // the same amount, so their sum stays put while the cart itself does not change.
    function getSyncBasis(currentCart: CheckoutCart): string {
        const totalBeforeCredit = Number(currentCart.total || 0) + Number(currentCart.credit_line_total || 0)
        return `${currentCart.id}|${isCreditWanted.value}|${totalBeforeCredit}`
    }

    // After a failed change some credit may be off the cart already: shows the cart and the choice as they really are,
    // and waits for the customer's next change rather than trying again by itself.
    async function recoverFromFailedSync(): Promise<void> {
        await options.cartStore.loadCart()
        useStoreCredit.value = appliedStoreCredit.value > 0
        lastSyncBasis = options.checkoutCart.value ? getSyncBasis(options.checkoutCart.value) : ""
    }

    // Puts store credit on the cart or takes it off, to match the customer's choice. The amount is set from
    // the cart total, so it is worked out again whenever the total before credit changes (items, shipping).
    async function sync(): Promise<void> {
        const currentCart = options.checkoutCart.value

        if (!currentCart?.id) {
            return
        }

        if (!isCreditWanted.value && appliedStoreCredit.value <= 0) {
            lastSyncBasis = ""
            return
        }

        const basis = getSyncBasis(currentCart)

        if (basis === lastSyncBasis) {
            return
        }

        try {
            await $api("/api/cart/store-credit", {
                method: "POST",
                credentials: "include",
                body: { cartId: currentCart.id, use: isCreditWanted.value }
            })
        } catch (error: unknown) {
            await recoverFromFailedSync()
            throw error
        }

        await options.cartStore.loadCart()
        lastSyncBasis = basis
    }

    // Forgets what was last applied, so the next sync applies the choice again.
    function reset(): void {
        lastSyncBasis = ""
    }

    return { balanceLabel, useStoreCredit, load, sync, reset }
}

export type CheckoutStoreCredit = ReturnType<typeof useCheckoutStoreCredit>
