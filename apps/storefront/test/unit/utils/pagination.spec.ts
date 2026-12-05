import { describe, expect, it } from 'vitest'

import { getPaginationItems } from '../../../app/utils/pagination'

describe('getPaginationItems', () => {
    it('shows nothing for a single page', () => {
        expect(getPaginationItems(1, 1)).toEqual([])
    })

    it('lists every page when there are only a few', () => {
        expect(getPaginationItems(1, 3)).toEqual([1, 2, 3])
        expect(getPaginationItems(2, 4)).toEqual([1, 2, 3, 4])
    })

    it('fills a single skipped page instead of showing a gap', () => {
        expect(getPaginationItems(4, 5)).toEqual([1, 2, 3, 4, 5])
    })

    it('collapses long ranges around the current page', () => {
        expect(getPaginationItems(6, 12)).toEqual([1, 'gap', 5, 6, 7, 'gap', 12])
        expect(getPaginationItems(1, 12)).toEqual([1, 2, 'gap', 12])
        expect(getPaginationItems(12, 12)).toEqual([1, 'gap', 11, 12])
    })
})
