<script setup lang="ts">
import type { ProductVariantDTO } from "@medusajs/types"

import { useProductPrice } from "~/composables/product/useProductPrice"
import { DEFAULT_CURENCY } from "~/utils/consts"

const {
    amountWithTax,
    amountWithoutTax,
    currencyCode = DEFAULT_CURENCY,
    showTaxLabel = true
} = defineProps<{
    amountWithTax: number
    amountWithoutTax: number
    currencyCode?: string
    showTaxLabel?: boolean
}>()

const selectedVariant = computed<ProductVariantDTO | null>(
    () =>
        ({
            inventory_quantity: 0,
            calculated_price: {
                calculated_amount: amountWithoutTax,
                calculated_amount_with_tax: amountWithTax,
                calculated_amount_without_tax: amountWithoutTax,
                original_amount: amountWithTax,
                currency_code: currencyCode,
                is_calculated_price_tax_inclusive: false,
                calculated_price: {
                    price_list_type: "default"
                }
            }
        }) as ProductVariantDTO
)

const { displayPrice, taxLabel } = useProductPrice(selectedVariant)
const hasTax = computed<boolean>(() => amountWithTax > amountWithoutTax)
</script>

<template>
    <div class="grid justify-items-end gap-0.5">
        <strong class="font-bold text-inherit">{{ displayPrice }}</strong>
        <span v-if="showTaxLabel && hasTax && taxLabel" class="text-xs leading-5 text-ink-subtle">{{ taxLabel }}</span>
    </div>
</template>
