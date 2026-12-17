import { describe, expect, it, vi } from 'vitest'

const language = vi.hoisted(() => ({ current: 'lt-LT' }))

vi.mock('~/utils/pageLanguage', () => ({ pageLanguage: () => language.current }))

const { countryName } = await import('~/utils/countryName')

describe('countryName', () => {
    it('names the country in the page language', () => {
        language.current = 'lt-LT'
        expect(countryName('de', 'Germany')).toBe('Vokietija')

        language.current = 'en-US'
        expect(countryName('DE', 'Germany')).toBe('Germany')
    })

    it('falls back to the given name or the code', () => {
        expect(countryName('xy', 'Somewhere')).toBe('Somewhere')
        expect(countryName('xy')).toBe('XY')
        expect(countryName(null, 'Germany')).toBe('Germany')
        expect(countryName(undefined)).toBe('')
    })
})
