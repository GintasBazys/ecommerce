import type { H3Event } from "h3"

import { fetchMedusaJson } from "#server/utils/medusa-proxy"

type StoreProductsResponse<Product> = {
    products?: Product[]
    count?: number
    limit?: number
    offset?: number
}

export async function fetchStoreProducts<Product>(event: H3Event, searchParams: URLSearchParams, endpoint = "/store/products") {
    return fetchMedusaJson<StoreProductsResponse<Product>>(event, `${endpoint}?${searchParams.toString()}`)
}

// The products with these ids, in that order, in one request. Any that the shop no longer sells are left out.
export async function fetchStoreProductsByIds<Product extends { id?: string | null }>(
    event: H3Event,
    ids: string[],
    { regionId, countryCode, fields }: { regionId: string; countryCode: string | null; fields: string }
): Promise<Product[]> {
    if (!ids.length) {
        return []
    }

    const searchParams = new URLSearchParams({ fields, region_id: regionId, limit: String(ids.length) })

    for (const id of ids) {
        searchParams.append("id[]", id)
    }
    if (countryCode) {
        searchParams.set("country_code", countryCode)
    }

    const { products } = await fetchStoreProducts<Product>(event, searchParams)
    const byId = new Map((products ?? []).map((product) => [product.id, product]))

    return ids.flatMap((id) => byId.get(id) ?? [])
}

const PAGE_SIZE = 200
const MAX_PRODUCTS = 3000

// Every product the shop sells, up to MAX_PRODUCTS, a page at a time.
export async function fetchAllStoreProducts<Product>(event: H3Event, searchParams: URLSearchParams): Promise<Product[]> {
    const all: Product[] = []
    let count = PAGE_SIZE

    while (all.length < Math.min(count, MAX_PRODUCTS)) {
        const pageParams = new URLSearchParams(searchParams)
        pageParams.set("limit", String(PAGE_SIZE))
        pageParams.set("offset", String(all.length))

        const page = await fetchStoreProducts<Product>(event, pageParams)
        if (!page.products?.length) {
            break
        }

        all.push(...page.products)
        count = page.count ?? all.length
    }

    return all
}
