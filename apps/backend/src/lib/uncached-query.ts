import type { RemoteQueryFunction } from "@medusajs/framework/types"

type Query = Omit<RemoteQueryFunction, symbol>

/**
 * `query` with its cache turned off, for stock that must be right at this moment. Medusa's availability helpers ask for
 * cached reads themselves, and the cache is cleared by an event subscriber that runs beside ours, so a handler of a
 * stock event could still read the stock from before it.
 */
export function uncachedQuery<T extends Query>(query: T): T {
  return new Proxy(query, {
    get(target, property, receiver) {
      if (property !== "graph") {
        return Reflect.get(target, property, receiver)
      }
      return (input: Parameters<Query["graph"]>[0], options?: Parameters<Query["graph"]>[1]) =>
        target.graph(input, { ...options, cache: { enable: false } })
    },
  })
}
