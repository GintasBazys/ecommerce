import type { ProductDTO } from "@medusajs/types"

import { genericError } from "#server/utils/errors"
import { resolveLocalizedHandle } from "#server/utils/localized-handles"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { parseCountryCode } from "#server/utils/query"
import { getRequiredRegionId } from "#server/utils/region"
import { VARIANT_AVAILABILITY_FIELDS } from "~~/shared/variant-availability"

// What the product page shows, beyond Medusa's default product fields.
const PRODUCT_PAGE_FIELDS = `*variants.calculated_price,${VARIANT_AVAILABILITY_FIELDS},*categories,+metadata`

// The product page's product by its handle in any language (a Lithuanian page's URL finds it too), with its
// handle in every language for useLocalizedRouteSlug. `product` is null when no product has the handle.
export default defineEventHandler(async (event) => {
    const query = getQuery(event)
    const handle = typeof query.handle === "string" ? query.handle.trim() : ""
    const regionId = getRequiredRegionId(query.region_id)
    const countryCode = parseCountryCode(query.country_code)

    setHeader(event, "Cache-Control", "no-store")

    if (!handle || !countryCode) {
        throw genericError(400)
    }

    try {
        const resolved = await resolveLocalizedHandle(event, "product", handle)

        if (!resolved) {
            return { product: null }
        }

        const params = new URLSearchParams({
            handle: resolved.ownHandle,
            fields: PRODUCT_PAGE_FIELDS,
            region_id: regionId,
            country_code: countryCode,
            limit: "1"
        })
        const { products } = await fetchMedusaJson<{ products?: ProductDTO[] }>(event, `/store/products?${params.toString()}`)
        const product = products?.[0] ?? null

        return product ? { product, handles: resolved.handles } : { product: null }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to fetch product")
    }
})
