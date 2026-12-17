import { computed } from "vue"

import type { ProductVariantDTO } from "@medusajs/types"
import type { Ref } from "vue"

import { DEFAULT_CURENCY } from "~/utils/consts"
import { formatPrice } from "~/utils/formatPrice"

type ProductVariantPrice = {
    calculated_amount?: number | null
    calculated_amount_with_tax?: number | null
    calculated_amount_without_tax?: number | null
    currency_code?: string | null
    is_calculated_price_tax_inclusive?: boolean | null
    original_amount?: number | null
}

type ProductVariantWithPrice = ProductVariantDTO & {
    calculated_price?: ProductVariantPrice | null
}

// Only prices from a "sale" price list that are below the original count as offers; other price lists are
// regular prices. The backend's getSaleSummary (apps/backend/src/lib/on-sale.ts) applies the same rule.
export function isSalePrice(variant: ProductVariantWithPrice | null | undefined): boolean {
    const price = variant?.calculated_price
    const calculated = Number(price?.calculated_amount)
    const original = Number(price?.original_amount)

    return price?.calculated_price?.price_list_type === "sale" && calculated > 0 && original > calculated
}

export function useProductPrice(selectedVariant: Ref<ProductVariantWithPrice | null>) {
    const { t } = useNuxtApp().$i18n
    const amountWithTax = computed<number | null>(() => selectedVariant.value?.calculated_price?.calculated_amount_with_tax ?? null)

    const amountWithoutTax = computed<number | null>(() => selectedVariant.value?.calculated_price?.calculated_amount_without_tax ?? null)

    const calculatedAmount = computed<number | null>(() => selectedVariant.value?.calculated_price?.calculated_amount ?? null)

    const currencyCode = computed<string>(() => selectedVariant.value?.calculated_price?.currency_code?.toUpperCase() || DEFAULT_CURENCY)

    const amountToShow = computed<number | null>(() => {
        const price = selectedVariant.value?.calculated_price
        if (!price) {return null}

        if (price.is_calculated_price_tax_inclusive) {
            return calculatedAmount.value
        }

        return amountWithTax.value ?? calculatedAmount.value
    })

    const displayPrice = computed<string>(() => (amountToShow.value != null ? formatPrice(amountToShow.value, currencyCode.value) : ""))

    const originalPrice = computed<string>(() => {
        const originalAmount = selectedVariant.value?.calculated_price?.original_amount

        if (typeof originalAmount !== "number" || amountToShow.value == null || originalAmount <= amountToShow.value) {
            return ""
        }

        return formatPrice(originalAmount, currencyCode.value)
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

    // Whole-percent saving, rounded down so it never overstates the discount (e.g. −100%).
    const discountPercent = computed<number | null>(() => {
        if (!isOnSale.value) {
            return null
        }

        const current = Number(selectedVariant.value?.calculated_price?.calculated_amount)
        const original = Number(selectedVariant.value?.calculated_price?.original_amount)

        if (!(original > 0) || !(current >= 0) || current >= original) {
            return null
        }

        const percent = Math.floor(((original - current) / original) * 100)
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
