import { beforeEach, describe, expect, it, vi } from 'vitest'

const fetchMedusaJson = vi.fn()

vi.mock('../../../../server/utils/medusa-proxy', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../server/utils/medusa-proxy')>()),
    fetchMedusaJson: (...args: unknown[]) => fetchMedusaJson(...args),
}))

type HomeContentHandler = (event: unknown) => Promise<unknown>

describe('GET /api/home-content', () => {
    let handler: HomeContentHandler
    let setHeader: ReturnType<typeof vi.fn>
    let query: Record<string, unknown>

    beforeEach(async () => {
        vi.resetModules()
        fetchMedusaJson.mockReset()
        setHeader = vi.fn()
        query = {}
        vi.stubGlobal('defineEventHandler', (value: HomeContentHandler) => value)
        vi.stubGlobal('setHeader', setHeader)
        vi.stubGlobal('getQuery', () => query)

        handler = (await import('../../../../server/api/home-content')).default as HomeContentHandler
    })

    it('requests the supported locale and drops banners without an image or link', async () => {
        query = { locale: 'lt' }
        fetchMedusaJson.mockResolvedValue({
            hero: [
                { id: 'hb_1', title: 'Winter sale', alt_text: 'Coats on sale', link_url: '/special-offers', image_url: 'https://cdn.test/a.webp' },
                { id: 'hb_2', title: 'Broken', link_url: '/x' },
            ],
            hero_side: [],
            promo: [{ id: 'hb_3', title: 'Gifts', link_url: 'https://example.com', image_url: 'https://cdn.test/b.webp' }],
            seo: null,
        })

        const result = await handler({})

        expect(fetchMedusaJson).toHaveBeenCalledWith({}, '/store/home-content?locale=lt', { method: 'GET' })
        expect(result).toEqual({
            hero: [{ id: 'hb_1', title: 'Winter sale', subtitle: null, alt_text: 'Coats on sale', link_url: '/special-offers', image_url: 'https://cdn.test/a.webp', mobile_image_url: null }],
            hero_side: [],
            promo: [{ id: 'hb_3', title: 'Gifts', subtitle: null, alt_text: 'Gifts', link_url: 'https://example.com', image_url: 'https://cdn.test/b.webp', mobile_image_url: null }],
            seo: null,
        })
        expect(setHeader).toHaveBeenCalledWith({}, 'Cache-Control', expect.stringContaining('s-maxage=60'))
    })

    it('falls back to the default locale and strips unsafe SEO markup', async () => {
        query = { locale: 'de' }
        fetchMedusaJson.mockResolvedValue({
            seo: { heading: 'Online shop', content_html: '<p onclick="steal()">Fast delivery</p><script>alert(1)</script>' },
        })

        const result = (await handler({})) as { seo: { heading: string; content_html: string } }

        expect(fetchMedusaJson).toHaveBeenCalledWith({}, '/store/home-content?locale=en', { method: 'GET' })
        expect(result.seo).toEqual({ heading: 'Online shop', content_html: '<p>Fast delivery</p>' })
    })

    it('returns empty content without caching when the backend fails', async () => {
        fetchMedusaJson.mockRejectedValue(new Error('down'))

        expect(await handler({})).toEqual({ hero: [], hero_side: [], promo: [], seo: null })
        expect(setHeader).toHaveBeenCalledWith({}, 'Cache-Control', 'no-store')
    })
})
