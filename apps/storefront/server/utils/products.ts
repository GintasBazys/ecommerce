import type { H3Event } from "h3"

import { fetchMedusaJson } from "#server/utils/medusa-proxy"

const DEFAULT_PAGE_SIZE = 200
const DEFAULT_MAX_FETCH = 3000
const DEFAULT_FETCH_CONCURRENCY = 4

type StoreProductsResponse<Product> = {
    products?: Product[]
    count?: number
    limit?: number
    offset?: number
}

type ProductFetchOptions = {
    pageSize?: number
    maxFetch?: number
    endpoint?: string
    concurrency?: number
}

async function mapWithConcurrency<Input, Output>(
    items: Input[],
    concurrency: number,
    mapper: (item: Input) => Promise<Output>
): Promise<Output[]> {
    const results: Output[] = []
    let nextIndex = 0

    async function worker(): Promise<void> {
        while (nextIndex < items.length) {
            const currentIndex = nextIndex
            nextIndex++
            results[currentIndex] = await mapper(items[currentIndex]!)
        }
    }

    const workerCount = Math.max(1, Math.min(concurrency, items.length))
    await Promise.all(Array.from({ length: workerCount }, () => worker()))

    return results
}

export async function fetchAllStoreProducts<Product>(event: H3Event, searchParams: URLSearchParams, options: ProductFetchOptions = {}) {
    const pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE
    const maxFetch = options.maxFetch ?? DEFAULT_MAX_FETCH
    const concurrency = options.concurrency ?? DEFAULT_FETCH_CONCURRENCY

    const endpoint = options.endpoint ?? "/store/products"
    const firstPage = await fetchStoreProductsPage<Product>(event, searchParams, pageSize, 0, endpoint)
    const firstProducts = firstPage.products
    const reportedCount = Number(firstPage.count ?? firstProducts.length)
    const totalCount = Number.isFinite(reportedCount) ? Math.max(reportedCount, firstProducts.length) : firstProducts.length
    const targetCount = Math.min(totalCount, maxFetch)

    if (firstProducts.length >= targetCount) {
        return {
            products: firstProducts.slice(0, targetCount),
            count: totalCount
        }
    }

    if (reportedCount < firstProducts.length) {
        const products = [...firstProducts]
        let nextOffset = firstProducts.length

        while (products.length < maxFetch) {
            const remainingCount = maxFetch - products.length
            const nextPage = await fetchStoreProductsPage<Product>(
                event,
                searchParams,
                Math.min(pageSize, remainingCount),
                nextOffset,
                endpoint
            )

            if (!nextPage.products.length) {
                break
            }

            products.push(...nextPage.products)
            nextOffset += nextPage.products.length

            if (nextPage.products.length < pageSize) {
                break
            }
        }

        return {
            products,
            count: Math.max(totalCount, products.length)
        }
    }

    const offsets: number[] = []
    for (let offset = firstProducts.length; offset < targetCount; offset += pageSize) {
        offsets.push(offset)
    }

    const remainingPages = await mapWithConcurrency(offsets, concurrency, (offset) =>
        fetchStoreProductsPage<Product>(event, searchParams, Math.min(pageSize, targetCount - offset), offset, endpoint)
    )

    const products = [...firstProducts]
    for (const page of remainingPages) {
        products.push(...page.products)
    }

    return {
        products: products.slice(0, targetCount),
        count: totalCount
    }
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

async function fetchStoreProductsPage<Product>(
    event: H3Event,
    searchParams: URLSearchParams,
    limit: number,
    offset: number,
    endpoint: string
) {
    const pageSearchParams = new URLSearchParams(searchParams)
    pageSearchParams.set("limit", String(limit))
    pageSearchParams.set("offset", String(offset))

    const response = await fetchStoreProducts<Product>(event, pageSearchParams, endpoint)

    return {
        products: Array.isArray(response.products) ? response.products : [],
        count: response.count
    }
}
