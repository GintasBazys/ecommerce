import type { MaybeRefOrGetter } from "vue"
import type { WishlistItem } from "~/types/wishlist"

import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { useSnackbar } from "~/composables/shared/useSnackbar"

// Save or remove a product from the signed-in customer's wishlist, with the snackbar feedback every
// wishlist button gives. Guests are asked to sign in.
export function useWishlistToggle(productId: MaybeRefOrGetter<string>) {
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
    function wasSavedOnServer(id: string): boolean {
        const serverItems = (nuxtApp.payload.pinia as { wishlist?: { items?: WishlistItem[] } } | undefined)?.wishlist?.items ?? []
        return serverItems.some((item) => item.product_id === id)
    }

    const saved = computed<boolean>(() => {
        const id = toValue(productId)
        return import.meta.server || isMounted.value ? wishlistStore.isProductSaved(id) : wasSavedOnServer(id)
    })
    const busy = computed<boolean>(() => wishlistStore.isProductMutating(toValue(productId)))
    const label = computed<string>(() => (saved.value ? t("wishlist.remove") : t("wishlist.add")))

    async function toggle(): Promise<void> {
        if (busy.value) {
            return
        }

        if (!customerStore.isAuthenticated) {
            showSnackbar(t("wishlist.signIn"), "info")
            return
        }

        try {
            const result = await wishlistStore.toggleProduct(toValue(productId))

            showSnackbar(result === "added" ? t("wishlist.added") : t("wishlist.removed"), "success")
        } catch (error) {
            console.error("Wishlist toggle failed", error)
            showSnackbar(apiErrorMessage(error, t("wishlist.failed")), "error")
        }
    }

    return { saved, busy, label, toggle }
}
