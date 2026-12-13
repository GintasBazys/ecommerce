import type { ProductDTO, ProductVariantDTO } from "@medusajs/types"
import type { MaybeRefOrGetter } from "vue"

import { usePostHog } from "~/composables/analytics/usePostHog"
import { useSnackbar } from "~/composables/shared/useSnackbar"
import { getApiErrorMessage } from "~~/shared/api-errors"

type AddToCartSource = "product_page" | "product_card"

type UseAddToCartOptions = {
    product?: MaybeRefOrGetter<ProductDTO | null | undefined>
    source?: AddToCartSource
}

const DEFAULT_ADD_TO_CART_ERROR = "Could not add this product to your cart. Please try again."

export function useAddToCart(options: UseAddToCartOptions = {}) {
    const cartStore = useCartStore()
    const posthog = usePostHog()
    const { showSnackbar } = useSnackbar()
    const adding = ref<boolean>(false)
    const errorMessage = ref<string | null>(null)

    function clearError(): void {
        errorMessage.value = null
    }

    // Leaving the page (unmounting the caller) cancels a pending add, so it cannot open the drawer or announce
    // success on whatever page the shopper moved to.
    let pending: AbortController | null = null
    onScopeDispose(() => pending?.abort())

    async function addToCart(variant: ProductVariantDTO | null | undefined, quantity = 1): Promise<void> {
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
            showSnackbar("Added to cart", "success")

            const product = options.product ? toValue(options.product) : null

            posthog?.capture("product_added_to_cart", {
                source: options.source,
                product_id: product?.id,
                product_name: product?.title,
                variant_id: variant.id,
                variant_name: variant.title,
                quantity,
                price: variant.calculated_price?.calculated_amount
            })
        } catch (error) {
            if (!controller.signal.aborted) {
                console.error("Product add to cart failed", error)
                errorMessage.value = getApiErrorMessage(error, DEFAULT_ADD_TO_CART_ERROR)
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
