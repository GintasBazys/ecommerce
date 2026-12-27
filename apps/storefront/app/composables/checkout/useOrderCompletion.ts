import type { CompleteCartPayload } from "~/types/checkout"

// The email a guest gave at checkout, kept so a reload does not ask for it again.
export function useGuestCheckoutEmailCookie() {
    return useCookie<string | null>("checkout_guest_email", { sameSite: "lax", path: "/" })
}

// Turns a paid cart into an order, for checkout and for the page shoppers come back to after paying on another site.
export function useOrderCompletion() {
    const { $api } = useNuxtApp()
    const router = useRouter()
    const localePath = useLocalePath()
    const cartStore = useCartStore()
    const guestCheckoutEmailCookie = useGuestCheckoutEmailCookie()

    // Returns the order's id. Medusa gives the same order again for a cart that already became one, for example
    // because Stripe's webhook was first.
    async function placeOrder(cartId: string | undefined): Promise<string> {
        const payload = await $api<CompleteCartPayload>("/api/cart/complete-cart", {
            method: "POST",
            credentials: "include",
            body: { cartId }
        })

        return payload.order.id
    }

    async function openConfirmation(orderId: string): Promise<void> {
        guestCheckoutEmailCookie.value = null
        await router.push(
            localePath({
                path: "/order-completed",
                // Only the order ID: completing the cart gave this browser access to the order.
                query: { orderId }
            })
        )
        await createNewCart(cartStore)
    }

    return { placeOrder, openConfirmation }
}
