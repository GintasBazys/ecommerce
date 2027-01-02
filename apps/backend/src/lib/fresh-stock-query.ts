import type { RemoteQueryFunction } from "@medusajs/framework/types"

type Query = Omit<RemoteQueryFunction, symbol>

// What Medusa's availability helpers (getVariantAvailability, getTotalVariantAvailability) read stock from.
const STOCK_ENTITIES = new Set(["product_variant_inventory_items", "sales_channel_locations"])

/**
 * `query` that never reads stock from the cache. Medusa's availability helpers ask for cached reads themselves, and
 * the cache is cleared by an event subscriber that runs beside ours, so a handler of a stock event could still read the
 * stock from before it. Other reads are left as they are.
 */
export function freshStockQuery<T extends Query>(query: T): T {
  return new Proxy(query, {
    get(target, property, receiver) {
      if (property !== "graph") {
        return Reflect.get(target, property, receiver)
      }
      return (input: Parameters<Query["graph"]>[0], options?: Parameters<Query["graph"]>[1]) =>
        target.graph(input, STOCK_ENTITIES.has(input.entity) ? { ...options, cache: { enable: false } } : options)
    },
  })
}
