import { describe, expect, it } from 'vitest'

import { toProductCard } from '../../../shared/product-card'

describe('toProductCard', () => {
    const product = {
        id: 'prod_1',
        title: 'Medusa Mug',
        handle: 'medusa-mug',
        thumbnail: null,
        subtitle: 'Ceramic',
        description: '<p>A mug.</p>',
        images: [{ id: 'img_1', url: 'https://cdn.test/1.webp', rank: 0 }, { id: 'img_2', url: 'https://cdn.test/2.webp', rank: 1 }],
        metadata: { averageRating: 4.5, internalNote: 'x' },
        categories: [{ id: 'pcat_1' }],
        collection: { id: 'pcol_1' },
        variants: [
            {
                id: 'variant_1',
                title: 'One size',
                sku: 'MUG-1',
                manage_inventory: true,
                allow_backorder: false,
                inventory_quantity: 3,
                created_at: '2026-01-01',
                calculated_price: {
                    id: 'pset_1',
                    calculated_amount: 8,
                    raw_calculated_amount: { value: '8', precision: 20 },
                    calculated_amount_with_tax: 9.68,
                    calculated_amount_without_tax: 8,
                    original_amount: 10,
                    original_amount_with_tax: 12.1,
                    currency_code: 'eur',
                    is_calculated_price_tax_inclusive: false,
                    is_original_price_tax_inclusive: false,
                    calculated_price: { id: 'price_1', price_list_id: 'plist_1', price_list_type: 'sale', min_quantity: null },
                    original_price: { id: 'price_2', price_list_type: null },
                },
            },
        ],
    }

    it('keeps exactly what the card shows', () => {
        expect(toProductCard(product)).toEqual({
            id: 'prod_1',
            title: 'Medusa Mug',
            handle: 'medusa-mug',
            image: 'https://cdn.test/1.webp',
            summary: 'A mug.',
            rating: 4.5,
            variants: [
                {
                    id: 'variant_1',
                    title: 'One size',
                    manage_inventory: true,
                    allow_backorder: false,
                    inventory_quantity: 3,
                    calculated_price: {
                        calculated_amount: 8,
                        calculated_amount_with_tax: 9.68,
                        calculated_amount_without_tax: 8,
                        original_amount: 10,
                        original_amount_with_tax: 12.1,
                        currency_code: 'eur',
                        is_calculated_price_tax_inclusive: false,
                        is_original_price_tax_inclusive: false,
                        calculated_price: { price_list_type: 'sale' },
                    },
                },
            ],
        })
    })

    it('prefers the thumbnail, and falls back to the subtitle and no rating', () => {
        const card = toProductCard({ ...product, thumbnail: 'https://cdn.test/t.webp', description: '<p></p>', metadata: { averageRating: 0 }, variants: null })

        expect(card).toMatchObject({ image: 'https://cdn.test/t.webp', summary: 'Ceramic', rating: null, variants: [] })
    })

    it('shortens a long description to what two lines can show', () => {
        expect(toProductCard({ ...product, description: 'a'.repeat(500) }).summary).toHaveLength(200)
    })
})
