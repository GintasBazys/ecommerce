import type { ProductDTO } from "@medusajs/types"
import type { H3Event } from "h3"
import type { FacetItem, ProductListingPage } from "~~/shared/product-listing"
import type { ProductView } from "~~/shared/product-view"

import { serverFailure } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import {
    buildStoreSearchRequest,
    type FacetCount,
    orderByHits,
    priceFieldFor,
    type ProductSearchFilters,
    type ProductSearchInput,
    type ProductSearchQuery,
    readFacetCounts,
    readPriceStats,
    readTaxFactor,
    type StoreSearchResponse,
    toIndexPriceBounds,
    toShownPriceStats
} from "#server/utils/product-search"
import { fetchStoreProducts } from "#server/utils/products"
import { parseCountryCode, parseIds, parseListingPage, parsePriceFilter } from "#server/utils/query"
import { getRequiredRegionId } from "#server/utils/region"
import { VARIANT_AVAILABILITY_FIELDS } from "~~/shared/variant-availability"

// Product listings (search results and category pages) served from the product search index:
// the index ranks, filters, facets and pages; /store/products then loads the page's products so
// cards show live region prices and stock.

export type ProductListingOptions<Item> = ProductSearchQuery & {
    regionId: string
    countryCode: string | null
    // What each product is sent as (a product card, a search suggestion).
    view: ProductView<Item>
}

const MAX_LISTING_LIMIT = 48

// The region, paging and filters a listing route reads from its query string; `categoryIdsParam`
// names the category filter's parameter. A missing or invalid region is rejected with a 400.
export function parseListingParams(
    query: Record<string, unknown>,
    { categoryIdsParam, defaultLimit }: { categoryIdsParam: string; defaultLimit: number }
): Pick<ProductListingOptions<unknown>, "regionId" | "countryCode" | "offset" | "limit"> & ProductSearchFilters {
    const { limit, offset } = parseListingPage(query, { defaultLimit, maxLimit: MAX_LISTING_LIMIT })

    return {
        regionId: getRequiredRegionId(query.region_id),
        countryCode: parseCountryCode(query.country_code) || null,
        offset,
        // A page of none would still run the search.
        limit: Math.max(limit, 1),
        categoryIds: parseIds(query[categoryIdsParam]),
        collectionIds: parseIds(query.collection_ids),
        typeIds: parseIds(query.type_ids),
        tagIds: parseIds(query.tag_ids),
        inStockOnly: String(query.in_stock_only ?? "false") === "true",
        minPrice: parsePriceFilter(query.min_price),
        maxPrice: parsePriceFilter(query.max_price)
    }
}

// A region's currency picks the index's price field, and a region and country's tax factor converts
// between shown and indexed prices (see readTaxFactor). Both rarely change, so they are kept for a few minutes.
const CACHE_TTL_MS = 5 * 60 * 1000

function createTtlCache<Value>() {
    const entries = new Map<string, { value: Value; expiresAt: number }>()
    return {
        get(key: string): Value | undefined {
            const entry = entries.get(key)
            return entry && entry.expiresAt > Date.now() ? entry.value : undefined
        },
        set(key: string, value: Value): void {
            entries.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS })
        }
    }
}

const regionCurrencies = createTtlCache<string | null>()
const taxFactors = createTtlCache<number>()

async function fetchRegionCurrency(event: H3Event, regionId: string): Promise<string | null> {
    const cached = regionCurrencies.get(regionId)
    if (cached !== undefined) {
        return cached
    }

    const { region } = await fetchMedusaJson<{ region?: { currency_code?: string | null } }>(
        event,
        `/store/regions/${encodeURIComponent(regionId)}?fields=id,currency_code`
    )
    const currencyCode = region?.currency_code ?? null
    regionCurrencies.set(regionId, currencyCode)
    return currencyCode
}

function taxFactorKey(regionId: string, countryCode: string | null) {
    return `${regionId}:${countryCode ?? ""}`
}

// Learned from the products each listing loads; a price filter on a cold cache reads it from one priced product first.
async function fetchTaxFactor(event: H3Event, regionId: string, countryCode: string | null): Promise<number> {
    const key = taxFactorKey(regionId, countryCode)
    const cached = taxFactors.get(key)
    if (cached !== undefined) {
        return cached
    }

    const searchParams = new URLSearchParams({ fields: "id,*variants.calculated_price", region_id: regionId, limit: "1" })
    if (countryCode) {
        searchParams.set("country_code", countryCode)
    }
    const { products } = await fetchStoreProducts<ProductDTO>(event, searchParams)
    const factor = readTaxFactor(products ?? []) ?? 1
    taxFactors.set(key, factor)
    return factor
}

async function runSearch(event: H3Event, input: ProductSearchInput) {
    const response = await fetchMedusaJson<StoreSearchResponse>(event, "/store/search", {
        method: "POST",
        body: JSON.stringify(buildStoreSearchRequest(input))
    })
    const result = response.results?.[0]
    if (!result) {
        throw serverFailure(502, "Medusa search returned no results entry")
    }
    return result
}

async function fetchProducts(
    event: H3Event,
    ids: string[],
    options: { regionId: string; countryCode: string | null; fields: string }
): Promise<ProductDTO[]> {
    if (!ids.length) {
        return []
    }

    // Prices and stock always, for the tax factor (readTaxFactor).
    const fields = [options.fields, "*variants.calculated_price", VARIANT_AVAILABILITY_FIELDS].join(",")
    const searchParams = new URLSearchParams({ fields, region_id: options.regionId, limit: String(ids.length) })
    for (const id of ids) {
        searchParams.append("id[]", id)
    }
    if (options.countryCode) {
        searchParams.set("country_code", options.countryCode)
    }

    const { products } = await fetchStoreProducts<ProductDTO>(event, searchParams)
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

export async function fetchProductListing<Item>(event: H3Event, options: ProductListingOptions<Item>): Promise<ProductListingPage<Item>> {
    const { regionId, countryCode, view, minPrice, maxPrice, ...query } = options
    const taxKey = taxFactorKey(regionId, countryCode)

    // Suggestions have no price facet or filter; only a price sort needs the currency.
    const needsCurrency = !query.suggest || query.sort === "price_asc" || query.sort === "price_desc"
    const currencyCode = needsCurrency ? await fetchRegionCurrency(event, regionId) : null
    // A price filter applies only where the index holds the currency's prices.
    const filtersPrice = priceFieldFor(currencyCode) !== null && (minPrice !== null || maxPrice !== null)
    const filterTaxFactor = filtersPrice ? await fetchTaxFactor(event, regionId, countryCode) : 1

    const input: ProductSearchInput = {
        ...query,
        currencyCode,
        matchStrategy: "all",
        ...toIndexPriceBounds(minPrice, maxPrice, filterTaxFactor)
    }

    let result = await runSearch(event, input)

    // Nothing matches every word: show what matches any of them instead.
    if (!query.suggest && !result.metadata.count && query.q.split(/\s+/).length > 1) {
        result = await runSearch(event, { ...input, matchStrategy: "any" })
    }

    const hitIds = result.hits.map((hit) => hit.id)
    const counts = readFacetCounts(result)

    const [products, categories, collections, types, tags] = await Promise.all([
        fetchProducts(event, hitIds, { regionId, countryCode, fields: view.fields }),
        labelFacet<{ id: string; name?: string }>(event, counts.categories, "/store/product-categories", "product_categories", "name"),
        labelFacet<{ id: string; title?: string }>(event, counts.collections, "/store/collections", "collections", "title"),
        labelFacet<{ id: string; value?: string }>(event, counts.types, "/store/product-types", "product_types", "value"),
        labelFacet<{ id: string; value?: string }>(event, counts.tags, "/store/product-tags", "product_tags", "value")
    ])

    const hydratedTaxFactor = readTaxFactor(products)
    if (hydratedTaxFactor !== null) {
        taxFactors.set(taxKey, hydratedTaxFactor)
    }
    const taxFactor = hydratedTaxFactor ?? taxFactors.get(taxKey) ?? 1

    return {
        products: products.map(view.toItem),
        count: result.metadata.count ?? products.length,
        offset: query.offset,
        limit: query.limit,
        facets: { categories, collections, types, tags },
        priceRange: { ...toShownPriceStats(readPriceStats(result, currencyCode), taxFactor), currencyCode }
    }
}
