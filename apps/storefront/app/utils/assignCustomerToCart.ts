type CartStore = ReturnType<typeof useCartStore>

function getErrorStatus(error: unknown): number | null {
    if (!error || typeof error !== "object") {
        return null
    }

    const maybeError = error as {
        statusCode?: unknown
        response?: {
            status?: unknown
        }
    }

    const statusCode = maybeError.statusCode
    if (typeof statusCode === "number") {
        return statusCode
    }

    const responseStatus = maybeError.response?.status
    if (typeof responseStatus === "number") {
        return responseStatus
    }

    return null
}

// Makes the cart the signed-in customer's: it takes their account, email and prices. A guest cart with an email already
// has a customer_id, of the guest customer Medusa keeps for that email, so it is compared rather than only checked.
export async function assignCustomerToCart(cartStore: CartStore, customerId: string): Promise<void> {
    const { $api } = useNuxtApp()
    if (!cartStore.cart?.id || cartStore.cart.customer_id === customerId) {
        return
    }

    // Null when the cart was linked but the server could not read it back.
    let response: { cart: CartStore["cart"] | null }

    try {
        response = await $api<{ cart: CartStore["cart"] | null }>("/api/account/assign-customer", {
            method: "POST",
            credentials: "include",
            body: {
                cartId: cartStore.cart.id
            }
        })
    } catch (error: unknown) {
        if (getErrorStatus(error) === 401) {
            return
        }

        throw error
    }

    if (response.cart) {
        cartStore.cart = response.cart
    } else {
        await cartStore.loadCart()
    }
}

// For sign-in and page loads, which must not fail because of the cart (an item no longer sold, a brief Medusa error).
// The guest cart stays as it is, and checkout links it before taking a payment.
export async function tryAssignCustomerToCart(cartStore: CartStore, customerId: string): Promise<void> {
    try {
        await assignCustomerToCart(cartStore, customerId)
    } catch (error: unknown) {
        console.error("Could not assign the customer to the cart", error)
    }
}
