import type { MaybeRefOrGetter } from "vue"
import type { ProductCardVariant } from "~~/shared/product-card"

import { useAnalytics } from "~/composables/analytics/useAnalytics"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { useSnackbar } from "~/composables/shared/useSnackbar"
import { addToCartParams } from "~/utils/analytics"
import { DEFAULT_CURENCY } from "~/utils/consts"

type UseAddToCartOptions = {
    // For analytics: the product's id and name.
    product?: MaybeRefOrGetter<{ id: string; title?: string | null } | null | undefined>
}


export function useAddToCart(options: UseAddToCartOptions = {}) {
    const cartStore = useCartStore()
    const { track } = useAnalytics()
    const { showSnackbar } = useSnackbar()
    const { t } = useNuxtApp().$i18n
    const { apiErrorMessage } = useApiErrorMessage()
    const adding = ref<boolean>(false)
    const errorMessage = ref<string | null>(null)

    function clearError(): void {
        errorMessage.value = null
    }

    // Leaving the page (unmounting the caller) cancels a pending add, so it cannot open the drawer or announce
    // success on whatever page the shopper moved to.
    let pending: AbortController | null = null
    onScopeDispose(() => pending?.abort())

    async function addToCart(variant: ProductCardVariant | null | undefined, quantity = 1): Promise<void> {
        if (!variant || adding.value) {
            return
        }

        const controller = new AbortController()
        pending = controller
        adding.value = true
        clearError()

        try {
            await cartStore.addLineItem(variant, quantity, { signal: controller.signal })
            if (controller.signal.aborted) {
                return
            }

            cartStore.openCartDrawer = true
            showSnackbar(t("cart.added"), "success")

            const product = options.product ? toValue(options.product) : null
            const params = addToCartParams(variant.calculated_price?.currency_code || DEFAULT_CURENCY, product, variant, quantity)

            if (params) {
                track("add_to_cart", params)
            }
        } catch (error) {
            if (!controller.signal.aborted) {
                console.error("Product add to cart failed", error)
                errorMessage.value = apiErrorMessage(error, t("cart.addFailed"))
            }
        } finally {
            pending = null
            adding.value = false
        }
    }

    return {
        adding: readonly(adding),
        errorMessage: readonly(errorMessage),
        addToCart,
        clearError
    }
}
