import { describe, expect, it } from 'vitest'

import { toSearchSuggestion } from '../../../shared/search-suggestion'

describe('toSearchSuggestion', () => {
    const product = {
        id: 'prod_1',
        title: 'Medusa Mug',
        handle: 'medusa-mug',
        thumbnail: null,
        subtitle: 'Ceramic',
        images: [{ url: 'https://cdn.test/1.webp' }, { url: 'https://cdn.test/2.webp' }],
        collection: { title: 'Kitchen' },
        type: { value: 'Mug' },
    }

    it('keeps the title and link, the first image and the collection', () => {
        expect(toSearchSuggestion(product)).toEqual({
            id: 'prod_1',
            title: 'Medusa Mug',
            handle: 'medusa-mug',
            image: 'https://cdn.test/1.webp',
            meta: 'Kitchen',
        })
    })

    it('falls back from the collection to the type, then the subtitle', () => {
        expect(toSearchSuggestion({ ...product, collection: null }).meta).toBe('Mug')
        expect(toSearchSuggestion({ ...product, collection: null, type: null }).meta).toBe('Ceramic')
        expect(toSearchSuggestion({ ...product, collection: null, type: null, subtitle: null }).meta).toBeNull()
    })
})
