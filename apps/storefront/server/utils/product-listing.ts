import type { ProductDTO } from "@medusajs/types"
import type { H3Event } from "h3"

import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import {
    buildStoreSearchRequest,
    type FacetCount,
    orderByHits,
    type ProductSearchFilters,
    type ProductSearchInput,
    type ProductSearchSort,
    readFacetCounts,
    readPriceStats,
    readTaxFactor,
    type StoreSearchResponse,
    toIndexPriceBounds,
    toShownPriceStats
} from "#server/utils/product-search"
import { fetchStoreProducts, VARIANT_AVAILABILITY_FIELDS } from "#server/utils/products"

// Product listings (search results and category pages) served from the product search index:
// the index ranks, filters, facets and pages; /store/products then loads the page's products so
// cards show live region prices and stock.

export type FacetItem = { id: string; label: string; count: number }

export type ProductListingOptions = ProductSearchFilters & {
    q: string
    regionId: string
    countryCode: string | null
    scopeCategoryId: string | null
    sort: ProductSearchSort
    offset: number
    limit: number
    suggest: boolean
    // /store/products fields for the cards, beyond prices and stock.
    extraFields?: string
}

export type ProductListing<Product> = {
    products: Product[]
    count: number
    offset: number
    limit: number
    facets: { categories: FacetItem[]; collections: FacetItem[]; types: FacetItem[]; tags: FacetItem[] }
    priceRange: { min: number | null; max: number | null; currencyCode: string | null }
}

// A region's currency picks the index's price field, and a region and country's tax factor converts
// between shown and indexed prices (see readTaxFactor). Both rarely change, so they are kept for a few minutes.
const CACHE_TTL_MS = 5 * 60 * 1000
const regionCurrencies = new Map<string, { currencyCode: string | null; expiresAt: number }>()
const taxFactors = new Map<string, { factor: number; expiresAt: number }>()

async function fetchRegionCurrency(event: H3Event, regionId: string): Promise<string | null> {
    const cached = regionCurrencies.get(regionId)
    if (cached && cached.expiresAt > Date.now()) {
        return cached.currencyCode
    }

    const { region } = await fetchMedusaJson<{ region?: { currency_code?: string | null } }>(
        event,
        `/store/regions/${encodeURIComponent(regionId)}?fields=id,currency_code`
    )
    const currencyCode = region?.currency_code ?? null
    regionCurrencies.set(regionId, { currencyCode, expiresAt: Date.now() + CACHE_TTL_MS })
    return currencyCode
}

function taxFactorKey(regionId: string, countryCode: string | null) {
    return `${regionId}:${countryCode ?? ""}`
}

function rememberTaxFactor(regionId: string, countryCode: string | null, factor: number) {
    taxFactors.set(taxFactorKey(regionId, countryCode), { factor, expiresAt: Date.now() + CACHE_TTL_MS })
}

function cachedTaxFactor(regionId: string, countryCode: string | null): number | null {
    const cached = taxFactors.get(taxFactorKey(regionId, countryCode))
    return cached && cached.expiresAt > Date.now() ? cached.factor : null
}

// Learned from the products each listing loads; a price filter on a cold cache reads it from one priced product first.
async function fetchTaxFactor(event: H3Event, regionId: string, countryCode: string | null): Promise<number> {
    const cached = cachedTaxFactor(regionId, countryCode)
    if (cached !== null) {
        return cached
    }

    const searchParams = new URLSearchParams({ fields: "id,*variants.calculated_price", region_id: regionId, limit: "1" })
    if (countryCode) {
        searchParams.set("country_code", countryCode)
    }
    const { products } = await fetchStoreProducts<ProductDTO>(event, searchParams)
    const factor = readTaxFactor(products ?? []) ?? 1
    rememberTaxFactor(regionId, countryCode, factor)
    return factor
}

async function runSearch(event: H3Event, input: ProductSearchInput) {
    const response = await fetchMedusaJson<StoreSearchResponse>(event, "/store/search", {
        method: "POST",
        body: JSON.stringify(buildStoreSearchRequest(input))
    })
    const result = response.results?.[0]
    if (!result) {
        throw createError({ statusCode: 502, statusMessage: "Invalid search response" })
    }
    return result
}

async function fetchProducts<Product extends { id?: string | null }>(
    event: H3Event,
    ids: string[],
    options: Pick<ProductListingOptions, "regionId" | "countryCode" | "extraFields">
): Promise<Product[]> {
    if (!ids.length) {
        return []
    }

    const fields = [options.extraFields, "*variants.calculated_price", VARIANT_AVAILABILITY_FIELDS].filter(Boolean).join(",")
    const searchParams = new URLSearchParams({ fields, region_id: options.regionId, limit: String(ids.length) })
    for (const id of ids) {
        searchParams.append("id[]", id)
    }
    if (options.countryCode) {
        searchParams.set("country_code", options.countryCode)
    }

    const { products } = await fetchStoreProducts<Product>(event, searchParams)
    return orderByHits(products ?? [], ids)
}

// Names for the facet ids. A facet whose names cannot be loaded is left out rather than failing the listing.
async function labelFacet<T extends { id: string }>(
    event: H3Event,
    counts: FacetCount[],
    path: string,
    key: string,
    labelField: keyof T & string
): Promise<FacetItem[]> {
    if (!counts.length) {
        return []
    }

    const searchParams = new URLSearchParams({ fields: `id,${labelField}`, limit: String(counts.length) })
    for (const { id } of counts) {
        searchParams.append("id[]", id)
    }

    try {
        const payload = await fetchMedusaJson<Record<string, T[] | undefined>>(event, `${path}?${searchParams.toString()}`)
        const labels = new Map((payload[key] ?? []).map((item) => [item.id, item[labelField]]))

        return counts
            .flatMap(({ id, count }) => {
                const label = labels.get(id)
                return typeof label === "string" && label ? [{ id, label, count }] : []
            })
            .sort((left, right) => left.label.localeCompare(right.label))
    } catch {
        return []
    }
}

export async function fetchProductListing<Product extends { id?: string | null; variants?: unknown[] | null } = ProductDTO>(
    event: H3Event,
    options: ProductListingOptions
): Promise<ProductListing<Product>> {
    const { regionId, countryCode, suggest, sort } = options

    // Suggestions have no price facet or filter; only a price sort needs the currency.
    const needsCurrency = !suggest || sort === "price_asc" || sort === "price_desc"
    const currencyCode = needsCurrency ? await fetchRegionCurrency(event, regionId) : null
    const filterTaxFactor =
        currencyCode && (options.minPrice !== null || options.maxPrice !== null) ? await fetchTaxFactor(event, regionId, countryCode) : 1

    const input: ProductSearchInput = {
        q: options.q,
        scopeCategoryId: options.scopeCategoryId,
        sort,
        offset: options.offset,
        limit: options.limit,
        currencyCode,
        suggest,
        matchStrategy: "all",
        categoryIds: options.categoryIds,
        collectionIds: options.collectionIds,
        typeIds: options.typeIds,
        tagIds: options.tagIds,
        inStockOnly: options.inStockOnly,
        ...toIndexPriceBounds(options.minPrice, options.maxPrice, filterTaxFactor)
    }

    let result = await runSearch(event, input)

    // Nothing matches every word: show what matches any of them instead.
    if (!suggest && !result.metadata.count && options.q.split(/\s+/).length > 1) {
        result = await runSearch(event, { ...input, matchStrategy: "any" })
    }

    const hitIds = result.hits.map((hit) => hit.id)
    const counts = readFacetCounts(result)

    const [products, categories, collections, types, tags] = await Promise.all([
        fetchProducts<Product>(event, hitIds, options),
        labelFacet<{ id: string; name?: string }>(event, counts.categories, "/store/product-categories", "product_categories", "name"),
        labelFacet<{ id: string; title?: string }>(event, counts.collections, "/store/collections", "collections", "title"),
        labelFacet<{ id: string; value?: string }>(event, counts.types, "/store/product-types", "product_types", "value"),
        labelFacet<{ id: string; value?: string }>(event, counts.tags, "/store/product-tags", "product_tags", "value")
    ])

    const hydratedTaxFactor = readTaxFactor(products)
    if (hydratedTaxFactor !== null) {
        rememberTaxFactor(regionId, countryCode, hydratedTaxFactor)
    }
    const taxFactor = hydratedTaxFactor ?? cachedTaxFactor(regionId, countryCode) ?? 1

    return {
        products,
        count: result.metadata.count ?? products.length,
        offset: options.offset,
        limit: options.limit,
        facets: { categories, collections, types, tags },
        priceRange: { ...toShownPriceStats(readPriceStats(result, currencyCode), taxFactor), currencyCode }
    }
}
