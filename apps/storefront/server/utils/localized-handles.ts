import type { H3Event } from "h3"
import type { LocalizedHandleEntityType, LocalizedHandles } from "~~/shared/localized-handles"

import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { DEFAULT_SHOP_LANGUAGE } from "~~/shared/locales"

type StoreLocalizedHandleResponse = {
    entity_id?: string
    handles?: LocalizedHandles
}

export type ResolvedHandle = {
    entityId: string
    // The record's own handle: the one Medusa's routes look records up by.
    ownHandle: string
    handles: LocalizedHandles
}

// Finds the record a URL handle names, whatever language the handle is in, or null when none does. Other
// upstream failures are thrown, as the record fetch would throw them.
export async function resolveLocalizedHandle(
    event: H3Event,
    entityType: LocalizedHandleEntityType,
    handle: string
): Promise<ResolvedHandle | null> {
    const searchParams = new URLSearchParams({ entity_type: entityType, handle })

    try {
        const payload = await fetchMedusaJson<StoreLocalizedHandleResponse>(event, `/store/localized-handles?${searchParams.toString()}`, {
            method: "GET"
        })
        const ownHandle = payload.handles?.[DEFAULT_SHOP_LANGUAGE]

        return payload.entity_id && ownHandle ? { entityId: payload.entity_id, ownHandle, handles: payload.handles ?? {} } : null
    } catch (error: unknown) {
        if (error && typeof error === "object" && "statusCode" in error && error.statusCode === 404) {
            return null
        }

        throw error
    }
}
