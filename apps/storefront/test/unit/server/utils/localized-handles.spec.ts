import { beforeEach, describe, expect, it, vi } from 'vitest'

const fetchMedusaJson = vi.fn()

vi.mock('../../../../server/utils/medusa-proxy', () => ({
    fetchMedusaJson: (...args: unknown[]) => fetchMedusaJson(...args),
}))

const { resolveLocalizedHandle } = await import('../../../../server/utils/localized-handles')

describe('resolveLocalizedHandle', () => {
    beforeEach(() => {
        fetchMedusaJson.mockReset()
    })

    it('returns the record, its own handle and its handle in every language', async () => {
        const handles = { 'en-US': 'medusa-sweatshirt', 'lt-LT': 'medusa-dzemperis' }
        fetchMedusaJson.mockResolvedValueOnce({ entity_id: 'prod_1', handles })

        await expect(resolveLocalizedHandle({} as never, 'product', 'medusa-dzemperis')).resolves.toEqual({
            entityId: 'prod_1',
            ownHandle: 'medusa-sweatshirt',
            handles,
        })
        expect(fetchMedusaJson).toHaveBeenCalledWith({}, '/store/localized-handles?entity_type=product&handle=medusa-dzemperis', { method: 'GET' })
    })

    it('returns null when no record has the handle and rethrows other failures', async () => {
        fetchMedusaJson.mockRejectedValueOnce(Object.assign(new Error('Not found'), { statusCode: 404 }))
        await expect(resolveLocalizedHandle({} as never, 'blog_post', 'nope')).resolves.toBeNull()

        const upstreamDown = Object.assign(new Error('Bad gateway'), { statusCode: 502 })
        fetchMedusaJson.mockRejectedValueOnce(upstreamDown)
        await expect(resolveLocalizedHandle({} as never, 'blog_post', 'nope')).rejects.toBe(upstreamDown)
    })
})
