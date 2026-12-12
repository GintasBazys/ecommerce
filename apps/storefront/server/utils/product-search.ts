// Builds requests for Medusa's POST /store/search against the "product" index declared in
// apps/backend/src/search/product.ts, and reads its answers. The field names here are that index's.

export const PRODUCT_SEARCH_SORTS = ["relevance", "newest", "oldest", "price_asc", "price_desc", "title_asc", "title_desc"] as const

export type ProductSearchSort = (typeof PRODUCT_SEARCH_SORTS)[number]

// Currencies the index holds a price_<currency> field for (SEARCH_PRICE_CURRENCIES in the backend).
const INDEXED_PRICE_CURRENCIES = new Set(["eur"])

// Facet options per group; more than a filter sidebar can usefully show.
const FACET_LIMIT = 50

export type ProductSearchFilters = {
    categoryIds: string[]
    collectionIds: string[]
    typeIds: string[]
    tagIds: string[]
    inStockOnly: boolean
    minPrice: number | null
    maxPrice: number | null
}

// What a listing asks of the index; the listing adds the region, and the search request the currency.
export type ProductSearchQuery = ProductSearchFilters & {
    q: string
    // A category page's own category: products must be in it, whatever the subcategory filter says.
    scopeCategoryId: string | null
    sort: ProductSearchSort
    offset: number
    limit: number
    // Typeahead: the last word matches as a prefix, and no facets are computed.
    suggest: boolean
}

export type ProductSearchInput = ProductSearchQuery & {
    currencyCode: string | null
    // "all" words must match; "any" is the fallback when that finds nothing. Suggestions always match "last".
    matchStrategy: "all" | "any"
}

type SearchFilterValue = string | number | boolean | string[] | Record<string, unknown>

type SortOrder = Record<string, "ASC" | "DESC">

export type StoreSearchRequest = {
    entity: "product"
    fields: string[]
    filters: Record<string, SearchFilterValue>
    pagination: { skip: number; take: number; order?: SortOrder }
    search_options: Record<string, unknown>
}

type ValueFacet = { type: "value"; values: { value: string; count: number }[] }
type StatsFacet = { type: "stats"; min: number; max: number; count: number }
type FacetResult = ValueFacet | StatsFacet | { type: "range" }

export type StoreSearchResult = {
    hits: { id: string; document?: { handle?: string } }[]
    facets?: Record<string, FacetResult>
    metadata: { skip: number; take: number; count: number | null }
}

export type StoreSearchResponse = {
    results: StoreSearchResult[]
}

export type FacetCount = { id: string; count: number }

export type ProductSearchFacetCounts = {
    categories: FacetCount[]
    collections: FacetCount[]
    types: FacetCount[]
    tags: FacetCount[]
}

export type ProductSearchPriceStats = { min: number | null; max: number | null }

export function parseProductSearchSort(value: unknown): ProductSearchSort {
    return PRODUCT_SEARCH_SORTS.includes(value as ProductSearchSort) ? (value as ProductSearchSort) : "relevance"
}

// The index field holding prices in a currency, or null when the index has none for it.
export function priceFieldFor(currencyCode: string | null): string | null {
    const currency = currencyCode?.toLowerCase()
    return currency && INDEXED_PRICE_CURRENCIES.has(currency) ? `price_${currency}` : null
}

// Index sort per listing sort; "price" stands for the currency's price field. Relevance keeps the engine's ranking.
const SORT_ORDERS: Record<Exclude<ProductSearchSort, "relevance">, [field: "created_at" | "title_sort" | "price", direction: "ASC" | "DESC"]> = {
    newest: ["created_at", "DESC"],
    oldest: ["created_at", "ASC"],
    title_asc: ["title_sort", "ASC"],
    title_desc: ["title_sort", "DESC"],
    price_asc: ["price", "ASC"],
    price_desc: ["price", "DESC"]
}

// A price sort without an indexed currency falls back to relevance.
function sortOrder(sort: ProductSearchSort, priceField: string | null): SortOrder | undefined {
    if (sort === "relevance") {
        return undefined
    }
    const [field, direction] = SORT_ORDERS[sort]
    if (field !== "price") {
        return { [field]: direction }
    }
    return priceField ? { [priceField]: direction } : undefined
}

export function buildStoreSearchRequest(input: ProductSearchInput): StoreSearchRequest {
    const priceField = priceFieldFor(input.currencyCode)
    const filters: StoreSearchRequest["filters"] = { q: input.q }

    if (input.scopeCategoryId) {
        filters.scope_category_ids = input.scopeCategoryId
    }

    // Array fields match any of the selected values with $overlaps; single-valued fields with $in.
    if (input.categoryIds.length) {
        filters.category_ids = { $overlaps: input.categoryIds }
    }
    if (input.collectionIds.length) {
        filters.collection_id = { $in: input.collectionIds }
    }
    if (input.typeIds.length) {
        filters.type_id = { $in: input.typeIds }
    }
    if (input.tagIds.length) {
        filters.tag_ids = { $overlaps: input.tagIds }
    }
    if (input.inStockOnly) {
        filters.in_stock = true
    }
    if (priceField && (input.minPrice !== null || input.maxPrice !== null)) {
        filters[priceField] = {
            ...(input.minPrice !== null ? { $gte: input.minPrice } : {}),
            ...(input.maxPrice !== null ? { $lte: input.maxPrice } : {})
        }
    }

    const order = sortOrder(input.sort, priceField)

    const facets = input.suggest
        ? undefined
        : [
              { field: "category_ids", limit: FACET_LIMIT },
              { field: "collection_id", limit: FACET_LIMIT },
              { field: "type_id", limit: FACET_LIMIT },
              { field: "tag_ids", limit: FACET_LIMIT },
              ...(priceField ? [{ field: priceField, type: "stats" }] : [])
          ]

    return {
        entity: "product",
        fields: ["id"],
        filters,
        pagination: { skip: input.offset, take: input.limit, ...(order ? { order } : {}) },
        search_options: {
            match_strategy: input.suggest ? "last" : input.matchStrategy,
            typo_tolerance: true,
            count: "exact",
            ...(facets ? { facets, disjunctive_facets: true } : {})
        }
    }
}

function valueFacet(result: StoreSearchResult, field: string): FacetCount[] {
    const facet = result.facets?.[field]
    if (facet?.type !== "value") {
        return []
    }
    return facet.values.filter((entry) => entry.value && entry.count > 0).map((entry) => ({ id: entry.value, count: entry.count }))
}

export function readFacetCounts(result: StoreSearchResult): ProductSearchFacetCounts {
    return {
        categories: valueFacet(result, "category_ids"),
        collections: valueFacet(result, "collection_id"),
        types: valueFacet(result, "type_id"),
        tags: valueFacet(result, "tag_ids")
    }
}

// The price span of the matches with every filter but price applied (the facets are disjunctive).
export function readPriceStats(result: StoreSearchResult, currencyCode: string | null): ProductSearchPriceStats {
    const field = priceFieldFor(currencyCode)
    const facet = field ? result.facets?.[field] : undefined
    if (facet?.type !== "stats" || !facet.count) {
        return { min: null, max: null }
    }
    return { min: facet.min, max: facet.max }
}

// Puts hydrated products back in the order the search engine ranked them, dropping any it no longer returns.
export function orderByHits<T extends { id?: string | null }>(products: T[], hitIds: string[]): T[] {
    const byId = new Map(products.flatMap((product) => (product.id ? [[product.id, product] as const] : [])))
    return hitIds.flatMap((id) => byId.get(id) ?? [])
}

// The index stores each region's pre-tax calculated price, while the storefront shows and filters
// on prices with the shopper's country tax. The ratio between the two converts the price filter
// into index amounts and the index's price span back into shown amounts. VAT is one rate per
// country here, so the ratio read from any priced variant holds for the whole catalogue.
type TaxedPrice = {
    calculated_amount_with_tax?: number | null
    calculated_amount_without_tax?: number | null
    is_calculated_price_tax_inclusive?: boolean | null
}

export function readTaxFactor(products: { variants?: unknown[] | null }[]): number | null {
    for (const product of products) {
        for (const variant of product.variants ?? []) {
            const price = (variant as { calculated_price?: TaxedPrice | null } | null)?.calculated_price
            if (!price) {
                continue
            }
            // A tax-inclusive price list already stores what is shown.
            if (price.is_calculated_price_tax_inclusive) {
                return 1
            }
            const withTax = price.calculated_amount_with_tax
            const withoutTax = price.calculated_amount_without_tax
            if (typeof withTax === "number" && typeof withoutTax === "number" && withoutTax > 0 && withTax >= withoutTax) {
                return withTax / withoutTax
            }
        }
    }
    return null
}

// Shown-price bounds as index amounts, widened by a cent so rounding never drops a product on the edge.
export function toIndexPriceBounds(minPrice: number | null, maxPrice: number | null, taxFactor: number) {
    return {
        minPrice: minPrice === null ? null : Math.max(0, minPrice / taxFactor - 0.01),
        maxPrice: maxPrice === null ? null : maxPrice / taxFactor + 0.01
    }
}

// The index's price span as shown prices, rounded outwards to whole amounts for the price filter.
export function toShownPriceStats(stats: ProductSearchPriceStats, taxFactor: number): ProductSearchPriceStats {
    return {
        min: stats.min === null ? null : Math.floor(stats.min * taxFactor),
        max: stats.max === null ? null : Math.ceil(stats.max * taxFactor)
    }
}
