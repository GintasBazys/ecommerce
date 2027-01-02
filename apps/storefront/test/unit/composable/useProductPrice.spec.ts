
import { describe, expect, it } from 'vitest'
import { ref } from 'vue'

import { useProductPrice } from '../../../app/composables/product/useProductPrice'
import { isSalePrice } from '../../../shared/variant-price'

import type { ProductVariantDTO } from '@medusajs/types'
import type { Ref } from 'vue'

type TestCalculatedPrice = {
    calculated_amount: number
    calculated_amount_with_tax?: number
    calculated_amount_without_tax?: number
    original_amount: number
    original_amount_with_tax?: number
    currency_code: string
    is_calculated_price_tax_inclusive?: boolean
    is_original_price_tax_inclusive?: boolean
    calculated_price: {
        price_list_type: string
    }
}

function createVariant(price: Partial<TestCalculatedPrice>): ProductVariantDTO {
    return {
        id: 'variant_1',
        calculated_price: {
            calculated_amount: 120,
            original_amount: 120,
            currency_code: 'EUR',
            calculated_price: {
                price_list_type: 'default'
            },
            ...price
        },
        inventory_quantity: 10
    } as unknown as ProductVariantDTO
}

function getProductPrice(selectedVariant: Ref<ProductVariantDTO | null>) {
    return useProductPrice(selectedVariant)
}

describe('useProductPrice', () => {
    it('returns empty price labels when no variant is selected', () => {
        const selectedVariant = ref<ProductVariantDTO | null>(null)
        const price = getProductPrice(selectedVariant)

        expect(price.displayPrice.value).toBe('')
        expect(price.originalPrice.value).toBe('')
        expect(price.taxLabel.value).toBe('')
    })

    it('compares an offer without tax and a regular price with tax as the shopper pays them', () => {
        const price = (calculated_amount: number, calculated_amount_with_tax: number) =>
            createVariant({
                calculated_amount,
                calculated_amount_with_tax,
                original_amount: 100,
                is_calculated_price_tax_inclusive: false,
                is_original_price_tax_inclusive: true,
                calculated_price: { price_list_type: 'sale' }
            })

        expect(getProductPrice(ref(price(85, 102.85))).isOnSale.value).toBe(false)
        expect(getProductPrice(ref(price(85, 102.85))).discountPercent.value).toBeNull()
        expect(getProductPrice(ref(price(50, 60.5))).discountPercent.value).toBe(39)
    })

    it('uses calculated amount for tax-inclusive prices', () => {
        const selectedVariant = ref<ProductVariantDTO | null>(
            createVariant({
                calculated_amount: 199.99,
                calculated_amount_with_tax: 240,
                calculated_amount_without_tax: 199.99,
                is_calculated_price_tax_inclusive: true
            })
        )
        const price = getProductPrice(selectedVariant)

        expect(price.displayPrice.value).toBe('€199.99')
        expect(price.taxLabel.value).toBe('Incl. €40.01 tax')
    })

    it('uses amount with tax for non-tax-inclusive prices', () => {
        const selectedVariant = ref<ProductVariantDTO | null>(
            createVariant({
                calculated_amount: 100,
                calculated_amount_with_tax: 121,
                calculated_amount_without_tax: 100,
                is_calculated_price_tax_inclusive: false
            })
        )
        const price = getProductPrice(selectedVariant)

        expect(price.displayPrice.value).toBe('€121.00')
        expect(price.taxLabel.value).toBe('Incl. €21.00 tax')
    })

    it('shows original price only when it is higher than the displayed price', () => {
        const selectedVariant = ref<ProductVariantDTO | null>(
            createVariant({
                calculated_amount: 75,
                calculated_amount_with_tax: 90,
                original_amount: 120
            })
        )
        const price = getProductPrice(selectedVariant)

        expect(price.originalPrice.value).toBe('€120.00')

        selectedVariant.value = createVariant({
            calculated_amount: 75,
            calculated_amount_with_tax: 90,
            original_amount: 80
        })

        expect(price.originalPrice.value).toBe('')
    })

    it('compares and shows both prices with tax when they are entered without it', () => {
        const price = getProductPrice(
            ref(createVariant({
                calculated_amount: 90,
                calculated_amount_with_tax: 108.9,
                original_amount: 100,
                original_amount_with_tax: 121,
                calculated_price: { price_list_type: 'sale' }
            }))
        )

        expect(price.displayPrice.value).toBe('€108.90')
        expect(price.originalPrice.value).toBe('€121.00')
        expect(price.discountPercent.value).toBe(10)
    })

    it('shows prices entered with tax as they were entered', () => {
        const price = getProductPrice(
            ref(createVariant({
                calculated_amount: 45,
                calculated_amount_with_tax: 45,
                calculated_amount_without_tax: 37.19,
                original_amount: 50,
                original_amount_with_tax: 50,
                is_calculated_price_tax_inclusive: true,
                is_original_price_tax_inclusive: true,
                calculated_price: { price_list_type: 'sale' }
            }))
        )

        expect(price.displayPrice.value).toBe('€45.00')
        expect(price.originalPrice.value).toBe('€50.00')
        expect(price.taxLabel.value).toBe('Incl. €7.81 tax')
    })

    it('falls back to calculated amount when amount with tax is missing', () => {
        const selectedVariant = ref<ProductVariantDTO | null>(
            createVariant({
                calculated_amount: 89.5,
                calculated_amount_without_tax: 75,
                is_calculated_price_tax_inclusive: false
            })
        )
        const price = getProductPrice(selectedVariant)

        expect(price.displayPrice.value).toBe('€89.50')
        expect(price.taxLabel.value).toBe('')
    })

    it('does not show a tax label when tax is zero or negative', () => {
        const selectedVariant = ref<ProductVariantDTO | null>(
            createVariant({
                calculated_amount: 100,
                calculated_amount_with_tax: 100,
                calculated_amount_without_tax: 100
            })
        )
        const price = getProductPrice(selectedVariant)

        expect(price.taxLabel.value).toBe('')

        selectedVariant.value = createVariant({
            calculated_amount: 100,
            calculated_amount_with_tax: 90,
            calculated_amount_without_tax: 100
        })

        expect(price.taxLabel.value).toBe('')
    })

    it('reacts when the selected variant changes', () => {
        const selectedVariant = ref<ProductVariantDTO | null>(
            createVariant({
                calculated_amount: 50,
                calculated_amount_with_tax: 60,
                calculated_amount_without_tax: 50
            })
        )
        const price = getProductPrice(selectedVariant)

        expect(price.displayPrice.value).toBe('€60.00')

        selectedVariant.value = createVariant({
            calculated_amount: 75,
            is_calculated_price_tax_inclusive: true
        })

        expect(price.displayPrice.value).toBe('€75.00')
    })

    it('treats only sale price list prices as offers', () => {
        expect(isSalePrice(createVariant({ calculated_amount: 75, original_amount: 100, calculated_price: { price_list_type: 'sale' } }))).toBe(true)
        expect(isSalePrice(createVariant({ calculated_amount: 75, original_amount: 100, calculated_price: { price_list_type: 'override' } }))).toBe(false)
        expect(isSalePrice(createVariant({ calculated_amount: 100, original_amount: 100, calculated_price: { price_list_type: 'sale' } }))).toBe(false)
        expect(isSalePrice(null)).toBe(false)
    })

    it('rounds the discount percent down and hides it when there is no real saving', () => {
        const selectedVariant = ref<ProductVariantDTO | null>(
            createVariant({ calculated_amount: 66.6, original_amount: 100, calculated_price: { price_list_type: 'sale' } })
        )
        const price = getProductPrice(selectedVariant)

        expect(price.isOnSale.value).toBe(true)
        expect(price.discountPercent.value).toBe(33)

        selectedVariant.value = createVariant({ calculated_amount: 99.5, original_amount: 100, calculated_price: { price_list_type: 'sale' } })
        expect(price.isOnSale.value).toBe(true)
        expect(price.discountPercent.value).toBeNull()

        // Floating point makes these 1.99… and 0.99…
        selectedVariant.value = createVariant({ calculated_amount: 9.8, original_amount: 10, calculated_price: { price_list_type: 'sale' } })
        expect(price.discountPercent.value).toBe(2)
        selectedVariant.value = createVariant({ calculated_amount: 9.9, original_amount: 10, calculated_price: { price_list_type: 'sale' } })
        expect(price.discountPercent.value).toBe(1)

        selectedVariant.value = createVariant({ calculated_amount: 50, original_amount: 100 })
        expect(price.isOnSale.value).toBe(false)
        expect(price.discountPercent.value).toBeNull()
    })
})
