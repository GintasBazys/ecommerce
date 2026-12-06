import type { ProductDTO } from "@medusajs/types"
import type { MaybeRefOrGetter } from "vue"

import { useSnackbar } from "~/composables/shared/useSnackbar"

// Save or remove a product from the signed-in customer's wishlist, with the snackbar feedback every
// wishlist button gives. Guests are asked to sign in.
export function useWishlistToggle(product: MaybeRefOrGetter<ProductDTO | null>) {
    const wishlistStore = useWishlistStore()
    const customerStore = useCustomerStore()
    const { showSnackbar } = useSnackbar()

    const saved = computed<boolean>(() => wishlistStore.isProductSaved(toValue(product)?.id))
    const busy = computed<boolean>(() => wishlistStore.isProductMutating(toValue(product)?.id))
    const label = computed<string>(() => (saved.value ? "Remove from wishlist" : "Add to wishlist"))

    async function toggle(): Promise<void> {
        const current = toValue(product)

        if (!current?.id || busy.value) {
            return
        }

        if (!customerStore.isAuthenticated) {
            showSnackbar("Sign in to save products to your wishlist.", "info")
            return
        }

        try {
            const result = await wishlistStore.toggleProduct(current)

            if (result === "added") {
                showSnackbar("Added to wishlist", "success")
            } else if (result === "removed") {
                showSnackbar("Removed from wishlist", "success")
            } else {
                showSnackbar("Could not update this product. Please try again.", "error")
            }
        } catch (error) {
            console.error("Wishlist toggle failed", error)
            showSnackbar("Could not update your wishlist. Please try again.", "error")
        }
    }

    return { saved, busy, label, toggle }
}
