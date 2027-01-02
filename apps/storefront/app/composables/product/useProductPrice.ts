import { computed } from "vue"

import type { Ref } from "vue"
import type { VariantPrice } from "~~/shared/variant-price"

import { DEFAULT_CURENCY } from "~/utils/consts"
import { formatPrice } from "~/utils/formatPrice"
import { isSalePrice, shownAmount, shownOriginalAmount } from "~~/shared/variant-price"

type ProductVariantWithPrice = {
    calculated_price?: VariantPrice | null
}

export function useProductPrice(selectedVariant: Ref<ProductVariantWithPrice | null>) {
    const { t } = useNuxtApp().$i18n
    const amountWithTax = computed<number | null>(() => selectedVariant.value?.calculated_price?.calculated_amount_with_tax ?? null)

    const amountWithoutTax = computed<number | null>(() => selectedVariant.value?.calculated_price?.calculated_amount_without_tax ?? null)

    const currencyCode = computed<string>(() => selectedVariant.value?.calculated_price?.currency_code?.toUpperCase() || DEFAULT_CURENCY)

    const amountToShow = computed<number | null>(() => shownAmount(selectedVariant.value?.calculated_price))

    const displayPrice = computed<string>(() => (amountToShow.value != null ? formatPrice(amountToShow.value, currencyCode.value) : ""))

    const originalAmount = computed<number | null>(() => shownOriginalAmount(selectedVariant.value?.calculated_price))

    const originalPrice = computed<string>(() => {
        if (originalAmount.value == null || amountToShow.value == null || originalAmount.value <= amountToShow.value) {
            return ""
        }

        return formatPrice(originalAmount.value, currencyCode.value)
    })

    const taxLabel = computed<string>(() => {
        if (amountWithTax.value != null && amountWithoutTax.value != null) {
            const tax = amountWithTax.value - amountWithoutTax.value

            if (tax <= 0) {
                return ""
            }

            return t("product.inclTax", { tax: formatPrice(tax, currencyCode.value) })
        }

        return ""
    })

    const isOnSale = computed<boolean>(() => isSalePrice(selectedVariant.value))

    // Whole-percent saving, rounded down so it never overstates the discount (e.g. −100%). The small tolerance keeps
    // 10 → 9.80 at 2%, which floating point makes 1.99…; the backend's getSaleSummary rounds the same way.
    const discountPercent = computed<number | null>(() => {
        const original = originalAmount.value

        if (!isOnSale.value || !original || amountToShow.value == null) {
            return null
        }

        const percent = Math.floor(((original - amountToShow.value) / original) * 100 + 1e-6)
        return percent >= 1 ? percent : null
    })

    return {
        displayPrice,
        originalPrice,
        taxLabel,
        isOnSale,
        discountPercent
    }
}
