import { describe, expect, it } from 'vitest'

import { defaultVariant } from '../../../shared/default-variant'

const variant = (id: string, inventory_quantity: number, sale = false) => ({
    id,
    manage_inventory: true,
    inventory_quantity,
    calculated_price: { calculated_amount: sale ? 8 : 10, original_amount: 10, calculated_price: { price_list_type: sale ? 'sale' : null } }
})

describe('defaultVariant', () => {
    it('prefers an orderable variant on sale, then any orderable one, then the first', () => {
        const soldOut = variant('sold-out', 0)
        const soldOutOffer = variant('sold-out-offer', 0, true)
        const regular = variant('regular', 3)
        const offer = variant('offer', 3, true)

        expect(defaultVariant([soldOut, soldOutOffer, regular, offer])?.id).toBe('offer')
        expect(defaultVariant([soldOut, soldOutOffer, regular])?.id).toBe('regular')
        expect(defaultVariant([soldOut, soldOutOffer])?.id).toBe('sold-out')
        expect(defaultVariant([{ ...regular, id: 'unpriced', calculated_price: null }, regular])?.id).toBe('regular')
        expect(defaultVariant([])).toBeNull()
    })
})
