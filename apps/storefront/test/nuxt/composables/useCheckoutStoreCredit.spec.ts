import { registerEndpoint } from "@nuxt/test-utils/runtime"
import { readBody } from "h3"
import { describe, expect, it, vi } from "vitest"
import { computed, ref, shallowRef } from "vue"

import type { CheckoutCart } from "~/types/checkout"

import { useCheckoutStoreCredit } from "~/composables/checkout/useCheckoutStoreCredit"

const syncCalls: unknown[] = []

registerEndpoint("/api/account/store-credit", { method: "GET", handler: () => ({ balance: 40, currency_code: "eur" }) })
registerEndpoint("/api/cart/store-credit", {
    method: "POST",
    handler: async (event) => {
        syncCalls.push(await readBody(event))
        return { success: true }
    }
})

function setup(initialCart: Record<string, unknown>) {
    const cart = shallowRef<CheckoutCart>(initialCart as unknown as CheckoutCart)
    const cartStore = { loadCart: vi.fn() } as unknown as ReturnType<typeof useCartStore>
    const storeCredit = useCheckoutStoreCredit({
        cartStore,
        checkoutCart: computed<CheckoutCart | null>(() => cart.value),
        currencyCode: computed(() => "eur"),
        isAuthenticated: ref(true)
    })
    return { cart, storeCredit }
}

describe("useCheckoutStoreCredit", () => {
    it("loads the balance and keeps credit already on the cart chosen", async () => {
        const { storeCredit } = setup({ id: "cart_1", total: 10, credit_lines: [{ reference: "store-credit", amount: 5 }] })

        await storeCredit.load()

        expect(storeCredit.balanceLabel.value).toBe("€40.00")
        expect(storeCredit.useStoreCredit.value).toBe(true)
    })

    it("applies the credit again only when the total before credit changes", async () => {
        syncCalls.length = 0
        const { cart, storeCredit } = setup({ id: "cart_2", total: 30, credit_line_total: 0 })
        await storeCredit.load()
        storeCredit.useStoreCredit.value = true

        await storeCredit.sync()
        cart.value = { ...cart.value, total: 0, credit_line_total: 30 } as CheckoutCart
        await storeCredit.sync()
        expect(syncCalls).toEqual([{ cartId: "cart_2", use: true }])

        cart.value = { ...cart.value, total: 5, credit_line_total: 30 } as CheckoutCart
        await storeCredit.sync()
        expect(syncCalls).toHaveLength(2)
    })
})
