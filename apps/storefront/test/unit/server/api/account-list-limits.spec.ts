import { beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchMedusaJson } = vi.hoisted(() => ({ fetchMedusaJson: vi.fn() }))

vi.mock('../../../../server/utils/medusa-proxy', () => ({ fetchMedusaJson }))
vi.mock('../../../../server/utils/auth-token', () => ({ requireSessionToken: () => 'token' }))

type Handler = (event: unknown) => Promise<unknown>

const ROUTES = {
    orders: () => import('../../../../server/api/orders/orders'),
    addresses: () => import('../../../../server/api/account/get-addresses'),
}

describe.each(Object.entries(ROUTES))('the %s list', (_name, load) => {
    let query: Record<string, unknown>

    async function requestedPage() {
        const handler = (await load()).default as Handler
        await handler({})
        const params = new URL(fetchMedusaJson.mock.calls.at(-1)?.[1] as string, 'http://medusa').searchParams
        return [params.get('limit'), params.get('offset')]
    }

    beforeEach(() => {
        fetchMedusaJson.mockReset().mockResolvedValue({})
        vi.stubGlobal('defineEventHandler', (value: Handler) => value)
        vi.stubGlobal('getQuery', () => query)
    })

    it('never asks Medusa for more than the account pages show at once', async () => {
        query = { limit: '1000000' }
        expect(await requestedPage()).toEqual(['50', '0'])
        query = { limit: '12' }
        expect(await requestedPage()).toEqual(['12', '0'])
    })
})
