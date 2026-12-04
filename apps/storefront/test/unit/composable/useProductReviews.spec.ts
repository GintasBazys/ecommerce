import { describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, ref, watch } from 'vue'

import { useProductReviews } from '../../../app/composables/product/useProductReviews'
import { flushNuxtUpdates } from '../../utils/async'

import type { ReviewApiResponse } from '../../../app/types/interfaces'
import type { ProductDTO } from '@medusajs/types'

function reviewResponse(id: string): ReviewApiResponse {
    return { reviews: [{ id, rating: 5, title: 'Review', first_name: 'Sam', last_name: 'Lee', content: 'Useful product', created_at: '2026-01-01' }] }
}

describe('useProductReviews', () => {
    it('aborts obsolete reads and ignores responses that still arrive', async () => {
        const requests: { signal: AbortSignal; resolve: (_response: ReviewApiResponse) => void }[] = []
        vi.stubGlobal('$fetch', (_url: string, { signal }: { signal: AbortSignal }) =>
            new Promise<ReviewApiResponse>((resolve) => requests.push({ signal, resolve })))
        vi.stubGlobal('ref', ref)
        vi.stubGlobal('computed', computed)
        vi.stubGlobal('watch', watch)
        const productId = ref('first')
        const scope = effectScope()
        const state = scope.run(() => useProductReviews({
            product: computed(() => ({ id: productId.value }) as ProductDTO),
            productMetadata: computed(() => ({})),
        }))!

        try {
            productId.value = 'second'
            await nextTick()
            expect(requests[0]!.signal.aborted).toBe(true)

            requests[1]!.resolve(reviewResponse('current-review'))
            requests[0]!.resolve(reviewResponse('obsolete-review'))
            await flushNuxtUpdates()
            expect(state.reviews.value.map(({ id }) => id)).toEqual(['current-review'])

            productId.value = 'third'
            await nextTick()
            expect(state.reviews.value).toEqual([])
            scope.stop()
            expect(requests[2]!.signal.aborted).toBe(true)
        } finally {
            scope.stop()
        }
    })
})
