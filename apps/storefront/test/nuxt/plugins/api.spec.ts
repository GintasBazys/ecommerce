import { registerEndpoint } from '@nuxt/test-utils/runtime'
import { getQuery } from 'h3'
import { describe, expect, it, vi } from 'vitest'

import { useApi } from '~/composables/shared/useApi'

const endpoint = vi.fn((event: Parameters<typeof getQuery>[0]) => getQuery(event))
registerEndpoint('/api/test-locale', endpoint)

// Every API call carries the page's language, which the server passes on to Medusa (getRequestLocale).
describe('$api and useApi', () => {
    it('send the page language with the caller\'s own query', async () => {
        await expect(useNuxtApp().$api('/api/test-locale', { query: { region_id: 'reg_1' } }))
            .resolves.toEqual({ region_id: 'reg_1', locale: 'en-US' })
    })

    it('send it from useApi as well', async () => {
        const { data } = await useApi<Record<string, string>>('/api/test-locale', { query: { limit: 4 } })

        expect(data.value).toEqual({ limit: '4', locale: 'en-US' })
    })
})
