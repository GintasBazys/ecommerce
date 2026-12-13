import type { ProductDTO } from "@medusajs/types"
import type { MaybeRefOrGetter } from "vue"
import type { WishlistItem } from "~/types/wishlist"

import { useSnackbar } from "~/composables/shared/useSnackbar"
import { getApiErrorMessage } from "~~/shared/api-errors"

// Save or remove a product from the signed-in customer's wishlist, with the snackbar feedback every
// wishlist button gives. Guests are asked to sign in.
export function useWishlistToggle(product: MaybeRefOrGetter<ProductDTO | null>) {
    const wishlistStore = useWishlistStore()
    const customerStore = useCustomerStore()
    const { showSnackbar } = useSnackbar()

    const nuxtApp = useNuxtApp()
    const isMounted = shallowRef<boolean>(false)
    onMounted(() => {
        isMounted.value = true
    })

    // The client reloads the wishlist right after start, and lazily hydrated cards (the home carousels) hydrate
    // later, so the live store can differ from what the server rendered. Until the button mounts it shows the
    // server's state from the payload, which keeps hydration consistent; the live state follows on mount.
    function wasSavedOnServer(productId: string | undefined): boolean {
        const serverItems = (nuxtApp.payload.pinia as { wishlist?: { items?: WishlistItem[] } } | undefined)?.wishlist?.items ?? []
        return Boolean(productId && serverItems.some((item) => item.product_id === productId))
    }

    const saved = computed<boolean>(() => {
        const productId = toValue(product)?.id
        return import.meta.server || isMounted.value ? wishlistStore.isProductSaved(productId) : wasSavedOnServer(productId)
    })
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
            showSnackbar(getApiErrorMessage(error, "Could not update your wishlist. Please try again."), "error")
        }
    }

    return { saved, busy, label, toggle }
}
