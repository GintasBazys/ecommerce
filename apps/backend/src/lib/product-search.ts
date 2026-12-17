import type { Event } from "@medusajs/framework/types"

/**
 * Helpers for the product search index (`src/search/product.ts`): which product
 * rows the index reads, how a row becomes a search document, and which
 * products an event touches. Kept free of Medusa runtime imports so they can
 * be unit tested.
 */

/** Currencies with a sortable, filterable `price_<currency>` field in the index. */
export const SEARCH_PRICE_CURRENCIES = ["eur"] as const

export type SearchPriceCurrency = (typeof SEARCH_PRICE_CURRENCIES)[number]

export type SearchPriceField = `price_${SearchPriceCurrency}`

export function searchPriceField(currency: SearchPriceCurrency): SearchPriceField {
  return `price_${currency}`
}

/** The product fields `query.graph` reads for each indexed product. */
export const PRODUCT_SEARCH_GRAPH_FIELDS = [
  "id",
  "title",
  "subtitle",
  "description",
  "handle",
  "status",
  "created_at",
  "collection_id",
  "type_id",
  "variants.id",
  "variants.title",
  "variants.sku",
  "variants.manage_inventory",
  "variants.allow_backorder",
  "sales_channels.id",
  "categories.id",
  "tags.id",
]

type Relation = { id?: string | null } | null

export type ProductSearchRow = {
  id: string
  title?: string | null
  subtitle?: string | null
  description?: string | null
  handle?: string | null
  status?: string | null
  created_at?: string | Date | null
  collection_id?: string | null
  type_id?: string | null
  variants?: ({
    id?: string | null
    title?: string | null
    sku?: string | null
    manage_inventory?: boolean | null
    allow_backorder?: boolean | null
  } | null)[] | null
  sales_channels?: Relation[] | null
  categories?: Relation[] | null
  tags?: Relation[] | null
}

export type ProductSearchDocument = {
  id: string
  title: string
  title_sort: string
  subtitle?: string
  description?: string
  handle?: string
  variant_titles: string[]
  skus: string[]
  status: string
  sales_channel_ids: string[]
  category_ids: string[]
  scope_category_ids: string[]
  collection_id?: string
  type_id?: string
  tag_ids: string[]
  in_stock: boolean
  created_at?: Date
  // The same text and handles in every other language (Translation Module, localized-handle module), so
  // a shopper finds "Medusa sportinės kelnės" by typing "sportinės".
  translated_titles: string[]
  translated_subtitles: string[]
  translated_descriptions: string[]
  translated_variant_titles: string[]
  localized_handles: string[]
} & Partial<Record<SearchPriceField, number>>

/** A product's text and handles in other languages, gathered from every locale. */
export type ProductTranslatedText = {
  titles: string[]
  subtitles: string[]
  descriptions: string[]
  variant_titles: string[]
  handles: string[]
}

type TranslationRow = { reference?: string | null; reference_id?: string | null; translations?: Record<string, unknown> | null }
type LocalizedHandleRow = { entity_id?: string | null; handle?: string | null }

function textOf(translations: Record<string, unknown> | null | undefined, key: string): string[] {
  const value = translations?.[key]
  return typeof value === "string" && value.trim() ? [value.trim()] : []
}

/**
 * Groups translation rows (products and their variants) and localized handles by product. Pass the
 * variant-to-product map so variant translations land on their product.
 */
export function groupTranslatedText(
  translations: TranslationRow[],
  handles: LocalizedHandleRow[],
  productIdByVariantId: ReadonlyMap<string, string>
): Map<string, ProductTranslatedText> {
  const grouped = new Map<string, ProductTranslatedText>()
  const entry = (productId: string) => {
    let text = grouped.get(productId)
    if (!text) {
      text = { titles: [], subtitles: [], descriptions: [], variant_titles: [], handles: [] }
      grouped.set(productId, text)
    }
    return text
  }

  for (const row of translations) {
    if (!row.reference_id) {
      continue
    }
    if (row.reference === "product") {
      const text = entry(row.reference_id)
      text.titles.push(...textOf(row.translations, "title"))
      text.subtitles.push(...textOf(row.translations, "subtitle"))
      text.descriptions.push(...textOf(row.translations, "description"))
    } else if (row.reference === "product_variant") {
      const productId = productIdByVariantId.get(row.reference_id)
      if (productId) {
        entry(productId).variant_titles.push(...textOf(row.translations, "title"))
      }
    }
  }

  for (const row of handles) {
    if (row.entity_id && row.handle) {
      entry(row.entity_id).handles.push(row.handle)
    }
  }

  return grouped
}

/** Per product: the lowest positive price in each currency. */
export type ProductPrices = Map<string, Partial<Record<SearchPriceCurrency, number>>>

function present(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

function ids(relations: Relation[] | null | undefined): string[] {
  return (relations ?? []).flatMap((relation) => (relation?.id ? [relation.id] : []))
}

function strings(values: (string | null | undefined)[]): string[] {
  return Array.from(new Set(values.flatMap((value) => present(value) ?? [])))
}

function toAmount(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") {
    return undefined
  }
  const amount = Number(value)
  // A zero or negative price is a pricing gap, not a free product.
  return Number.isFinite(amount) && amount > 0 ? amount : undefined
}

/** The lowest positive calculated price across a product's variants. */
export function lowestCalculatedPrice(variants: ({ calculated_price?: { calculated_amount?: unknown } | null } | null)[] | null | undefined): number | undefined {
  let lowest: number | undefined
  for (const variant of variants ?? []) {
    const amount = toAmount(variant?.calculated_price?.calculated_amount)
    if (amount !== undefined && (lowest === undefined || amount < lowest)) {
      lowest = amount
    }
  }
  return lowest
}

type ProductSearchVariant = NonNullable<NonNullable<ProductSearchRow["variants"]>[number]>

/** Whether buying the variant depends on its stock: inventory-managed and not backorderable. */
export function needsStock(variant: ProductSearchVariant): boolean {
  return variant.manage_inventory !== false && variant.allow_backorder !== true
}

/**
 * Whether any variant can be bought: one that does not need stock, or has
 * stock available. Mirrors the storefront's `isVariantAvailable`
 * (`apps/storefront/shared/variant-availability.ts`).
 */
export function isRowInStock(row: ProductSearchRow, availableVariantIds: ReadonlySet<string>): boolean {
  return (row.variants ?? []).some((variant) =>
    variant?.id ? !needsStock(variant) || availableVariantIds.has(variant.id) : false
  )
}

export function toProductSearchDocument(
  row: ProductSearchRow,
  prices: ProductPrices,
  availableVariantIds: ReadonlySet<string>,
  translated?: ProductTranslatedText
): ProductSearchDocument {
  const variants = (row.variants ?? []).filter((variant): variant is NonNullable<typeof variant> => Boolean(variant))
  const title = present(row.title) ?? ""
  const categoryIds = ids(row.categories)
  const document: ProductSearchDocument = {
    id: row.id,
    title,
    // Case-insensitive A–Z order for listings.
    title_sort: title.toLocaleLowerCase("en"),
    subtitle: present(row.subtitle),
    description: present(row.description),
    handle: present(row.handle),
    variant_titles: strings(variants.map((variant) => variant.title)),
    skus: strings(variants.map((variant) => variant.sku)),
    status: row.status ?? "draft",
    sales_channel_ids: ids(row.sales_channels),
    category_ids: categoryIds,
    scope_category_ids: categoryIds,
    collection_id: present(row.collection_id),
    type_id: present(row.type_id),
    tag_ids: ids(row.tags),
    in_stock: isRowInStock(row, availableVariantIds),
    created_at: row.created_at ? new Date(row.created_at) : undefined,
    translated_titles: strings(translated?.titles ?? []),
    translated_subtitles: strings(translated?.subtitles ?? []),
    translated_descriptions: strings(translated?.descriptions ?? []),
    translated_variant_titles: strings(translated?.variant_titles ?? []),
    localized_handles: strings(translated?.handles ?? []),
  }

  const productPrices = prices.get(row.id)
  for (const currency of SEARCH_PRICE_CURRENCIES) {
    const amount = productPrices?.[currency]
    if (amount !== undefined) {
      document[searchPriceField(currency)] = amount
    }
  }

  return document
}

/** The string IDs an event carries under `key`, whether it sends one or a batch. */
export function eventIds(event: Pick<Event, "data">, key: "id" | "inventory_item_id" = "id"): string[] {
  const data = event.data
  const value = data && typeof data === "object" ? (data as Record<string, unknown>)[key] : undefined
  const values = Array.isArray(value) ? value : [value]
  return values.filter((entry): entry is string => typeof entry === "string" && entry.length > 0)
}

/** Only a deleted product leaves the index; deleted variants just update it. */
export function isProductDeleteEvent(event: Pick<Event, "name">): boolean {
  return event.name === "product.deleted"
}

export const PRODUCT_SEARCH_EVENTS = [
  "product.created",
  "product.updated",
  "product.deleted",
  "product-variant.created",
  "product-variant.updated",
  "product-variant.deleted",
  "inventory-level.created",
  "inventory-level.updated",
  "inventory-level.deleted",
  "inventory-item.updated",
  // Translated text and localized handles are indexed too.
  "translation.created",
  "translation.updated",
  "translation.deleted",
  "localized-handle.updated",
]
