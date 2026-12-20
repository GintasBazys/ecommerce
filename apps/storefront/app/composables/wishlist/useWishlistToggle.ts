import type { MaybeRefOrGetter } from "vue"
import type { WishlistItem } from "~/types/wishlist"
import type { ProductCardProduct } from "~~/shared/product-card"

import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { useSnackbar } from "~/composables/shared/useSnackbar"

// Save or remove a product from the signed-in customer's wishlist, with the snackbar feedback every
// wishlist button gives. Guests are asked to sign in.
export function useWishlistToggle(product: MaybeRefOrGetter<ProductCardProduct | null>) {
    const wishlistStore = useWishlistStore()
    const customerStore = useCustomerStore()
    const { showSnackbar } = useSnackbar()
    const { t } = useNuxtApp().$i18n
    const { apiErrorMessage } = useApiErrorMessage()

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
    const label = computed<string>(() => (saved.value ? t("wishlist.remove") : t("wishlist.add")))

    async function toggle(): Promise<void> {
        const current = toValue(product)

        if (!current?.id || busy.value) {
            return
        }

        if (!customerStore.isAuthenticated) {
            showSnackbar(t("wishlist.signIn"), "info")
            return
        }

        try {
            const result = await wishlistStore.toggleProduct(current)

            if (result === "added") {
                showSnackbar(t("wishlist.added"), "success")
            } else if (result === "removed") {
                showSnackbar(t("wishlist.removed"), "success")
            } else {
                showSnackbar(t("wishlist.productFailed"), "error")
            }
        } catch (error) {
            console.error("Wishlist toggle failed", error)
            showSnackbar(apiErrorMessage(error, t("wishlist.failed")), "error")
        }
    }

    return { saved, busy, label, toggle }
}
