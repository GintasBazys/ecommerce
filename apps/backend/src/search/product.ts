import type { Event, SearchTypes } from "@medusajs/framework/types"
import {
  defineSearchIndex,
  getVariantAvailability,
  graphConsume,
  graphSeed,
  QueryContext,
  search,
} from "@medusajs/framework/utils"

import {
  eventIds,
  isProductDeleteEvent,
  lowestCalculatedPrice,
  groupTranslatedText,
  needsStock,
  PRODUCT_SEARCH_EVENTS,
  PRODUCT_SEARCH_GRAPH_FIELDS,
  ProductPrices,
  ProductSearchRow,
  ProductTranslatedText,
  SEARCH_PRICE_CURRENCIES,
  searchPriceField,
  toProductSearchDocument,
} from "../lib/product-search"
import { freshStockQuery } from "../lib/fresh-stock-query"

// The storefront's product search (`POST /store/search`, entity "product"), in every language: each
// product's translations and localized handles are indexed beside its own text. Hits
// carry only id and handle; the storefront hydrates them through /store/products
// so cards show live prices and stock. `status` and `sales_channel_ids` are
// filterable, so Medusa scopes every store query to published products in the
// publishable key's sales channels.
const priceFields = Object.fromEntries(
  SEARCH_PRICE_CURRENCIES.map((currency) => [
    searchPriceField(currency),
    search.float().filterable().sortable().facetable({ types: ["range", "stats"] }).retrievable(false),
  ])
)

const productSearchFields = search.define({
  id: search.keyword().filterable(),
  handle: search.keyword().searchable({ weight: 2 }),
  title: search.text().searchable({ weight: 10 }).retrievable(false),
  title_sort: search.keyword().sortable().retrievable(false),
  subtitle: search.text().searchable({ weight: 4 }).retrievable(false),
  description: search.text().searchable({ weight: 1 }).retrievable(false),
  variant_titles: search.text().array().searchable({ weight: 3 }).retrievable(false),
  skus: search.keyword().array().searchable({ weight: 5 }).retrievable(false),
  status: search.keyword().filterable().retrievable(false),
  sales_channel_ids: search.keyword().array().filterable().retrievable(false),
  category_ids: search.keyword().array().filterable().facetable().retrievable(false),
  // The same categories, for scoping a category page. Disjunctive faceting drops a facet's own field
  // from the filters, so scoping on category_ids would let its subcategory facet count the whole catalogue.
  scope_category_ids: search.keyword().array().filterable().retrievable(false),
  collection_id: search.keyword().filterable().facetable().retrievable(false),
  type_id: search.keyword().filterable().facetable().retrievable(false),
  tag_ids: search.keyword().array().filterable().facetable().retrievable(false),
  in_stock: search.boolean().filterable().facetable().retrievable(false),
  created_at: search.date().sortable().retrievable(false),
  // Every other language's text and handles, weighted like the original fields.
  translated_titles: search.text().array().searchable({ weight: 10 }).retrievable(false),
  translated_subtitles: search.text().array().searchable({ weight: 4 }).retrievable(false),
  translated_descriptions: search.text().array().searchable({ weight: 1 }).retrievable(false),
  translated_variant_titles: search.text().array().searchable({ weight: 3 }).retrievable(false),
  localized_handles: search.keyword().array().searchable({ weight: 2 }).retrievable(false),
  ...priceFields,
})

type SearchContainer = SearchTypes.SearchIngestionContext["container"]
type TranslationRow = Parameters<typeof groupTranslatedText>[0][number]
type LocalizedHandleRow = Parameters<typeof groupTranslatedText>[1][number]

// One calculated-price read per currency per page, priced in the first region
// that sells in that currency, so sale price lists are what's sorted on.
async function loadPrices(container: SearchContainer, productIds: string[]): Promise<ProductPrices> {
  const prices: ProductPrices = new Map()
  if (!productIds.length) {
    return prices
  }

  const { data: regions } = await container.query.graph({
    entity: "region",
    fields: ["id", "currency_code"],
  })

  for (const currency of SEARCH_PRICE_CURRENCIES) {
    const region = (regions as { id: string; currency_code: string }[]).find((entry) => entry.currency_code === currency)
    if (!region) {
      continue
    }

    const { data } = await container.query.graph({
      entity: "product",
      fields: ["id", "variants.calculated_price.calculated_amount"],
      filters: { id: productIds },
      context: { variants: { calculated_price: QueryContext({ region_id: region.id, currency_code: currency }) } },
    })

    for (const product of data as { id: string; variants?: { calculated_price?: { calculated_amount?: unknown } | null }[] }[]) {
      const lowest = lowestCalculatedPrice(product.variants)
      if (lowest !== undefined) {
        prices.set(product.id, { ...prices.get(product.id), [currency]: lowest })
      }
    }
  }

  return prices
}

// Variants with stock in at least one of their product's sales channels.
async function loadAvailableVariantIds(container: SearchContainer, rows: ProductSearchRow[]): Promise<Set<string>> {
  const variantsByChannel = new Map<string, string[]>()
  for (const row of rows) {
    const managed = (row.variants ?? []).flatMap((variant) =>
      variant?.id && needsStock(variant) ? [variant.id] : []
    )
    for (const channel of row.sales_channels ?? []) {
      if (channel?.id && managed.length) {
        variantsByChannel.set(channel.id, [...(variantsByChannel.get(channel.id) ?? []), ...managed])
      }
    }
  }

  const available = new Set<string>()
  const query = freshStockQuery(container.query)
  for (const [salesChannelId, variantIds] of variantsByChannel) {
    const availability = await getVariantAvailability(query, { variant_ids: variantIds, sales_channel_id: salesChannelId })
    for (const [variantId, entry] of Object.entries(availability)) {
      if (Number(entry?.availability) > 0) {
        available.add(variantId)
      }
    }
  }
  return available
}

// Each product's (and its variants') translations in every locale, and its localized handles.
async function loadTranslatedText(container: SearchContainer, rows: ProductSearchRow[]): Promise<Map<string, ProductTranslatedText>> {
  const productIdByVariantId = new Map<string, string>()
  for (const row of rows) {
    for (const variant of row.variants ?? []) {
      if (variant?.id) {
        productIdByVariantId.set(variant.id, row.id)
      }
    }
  }

  const productIds = rows.map((row) => row.id)
  if (!productIds.length) {
    return new Map()
  }

  const [{ data: translations }, { data: handles }] = await Promise.all([
    container.query.graph({
      entity: "translations",
      fields: ["reference", "reference_id", "translations"],
      filters: { reference_id: [...productIds, ...productIdByVariantId.keys()] },
    }),
    container.query.graph({
      entity: "localized_handle",
      fields: ["entity_id", "handle"],
      filters: { entity_type: "product", entity_id: productIds },
    }),
  ])

  return groupTranslatedText(translations as TranslationRow[], handles as LocalizedHandleRow[], productIdByVariantId)
}

async function toDocuments(rows: ProductSearchRow[], context: SearchTypes.SearchIngestionContext) {
  const [prices, availableVariantIds, translated] = await Promise.all([
    loadPrices(context.container, rows.map((row) => row.id)),
    loadAvailableVariantIds(context.container, rows),
    loadTranslatedText(context.container, rows),
  ])
  return rows.map((row) => toProductSearchDocument(row, prices, availableVariantIds, translated.get(row.id)))
}

// The inventory items an inventory event touches. Inventory-level events usually carry the item id;
// when one does not, it is looked up from the level.
async function resolveInventoryItemIds(event: Event, query: SearchContainer["query"]): Promise<string[]> {
  if (event.name.startsWith("inventory-item.")) {
    return eventIds(event)
  }

  const itemIds = eventIds(event, "inventory_item_id")
  const levelIds = eventIds(event)
  if (itemIds.length || !levelIds.length) {
    return itemIds
  }

  const { data } = await query.graph({ entity: "inventory_level", fields: ["inventory_item_id"], filters: { id: levelIds }, withDeleted: true })
  return (data as { inventory_item_id?: string | null }[]).flatMap((level) => (level.inventory_item_id ? [level.inventory_item_id] : []))
}

// Maps variant and inventory events to the products whose documents they change.
async function resolveProductIds(event: Event, context: SearchTypes.SearchIngestionContext): Promise<string[]> {
  const { query } = context.container

  if (event.name.startsWith("product.")) {
    return eventIds(event)
  }

  if (event.name === "localized-handle.updated") {
    const data = event.data as { entity_type?: string } | undefined
    return data?.entity_type === "product" ? eventIds(event) : []
  }

  if (event.name.startsWith("translation.")) {
    const ids = eventIds(event)
    if (!ids.length) {
      return []
    }
    const { data } = await query.graph({
      entity: "translations",
      fields: ["reference", "reference_id"],
      filters: { id: ids },
      withDeleted: true,
    })
    const rows = data as TranslationRow[]
    const productIds = rows.flatMap((row) => (row.reference === "product" && row.reference_id ? [row.reference_id] : []))
    const variantIds = rows.flatMap((row) => (row.reference === "product_variant" && row.reference_id ? [row.reference_id] : []))
    if (variantIds.length) {
      const { data: variants } = await query.graph({ entity: "product_variant", fields: ["product_id"], filters: { id: variantIds }, withDeleted: true })
      productIds.push(...(variants as { product_id?: string | null }[]).flatMap((variant) => (variant.product_id ? [variant.product_id] : [])))
    }
    return productIds
  }

  if (event.name.startsWith("product-variant.")) {
    const ids = eventIds(event)
    if (!ids.length) {
      return []
    }
    const { data } = await query.graph({ entity: "product_variant", fields: ["product_id"], filters: { id: ids }, withDeleted: true })
    return (data as { product_id?: string | null }[]).flatMap((variant) => (variant.product_id ? [variant.product_id] : []))
  }

  const inventoryItemIds = await resolveInventoryItemIds(event, query)
  if (!inventoryItemIds.length) {
    return []
  }

  const { data } = await query.graph({ entity: "inventory_item", fields: ["variants.product_id"], filters: { id: inventoryItemIds } })
  return (data as { variants?: ({ product_id?: string | null } | null)[] | null }[]).flatMap((item) =>
    (item.variants ?? []).flatMap((variant) => (variant?.product_id ? [variant.product_id] : []))
  )
}

export default defineSearchIndex({
  name: "product",
  entity: "product",
  fields: productSearchFields,
  settings: {
    typo_tolerance: { enabled: true },
  },
  events: PRODUCT_SEARCH_EVENTS,
  seed: graphSeed({
    fields: PRODUCT_SEARCH_GRAPH_FIELDS,
    transform: (rows: ProductSearchRow[], context) => toDocuments(rows, context),
  }),
  consume: graphConsume({
    fields: PRODUCT_SEARCH_GRAPH_FIELDS,
    transform: (rows: ProductSearchRow[], context) => toDocuments(rows, context),
    resolve_ids: async (event, context) => Array.from(new Set(await resolveProductIds(event, context))),
    is_delete: isProductDeleteEvent,
  }),
})
