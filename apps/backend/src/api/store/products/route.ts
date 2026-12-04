import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { GET as getProducts } from "@medusajs/medusa/api/store/products/route"

// Inventory and location links can change independently of the cached product.
// Keep Medusa's product filtering, field selection, pricing and channel checks,
// but read the availability inputs directly on every request.
export const GET: typeof getProducts = async (req, res) => {
  const scope = req.scope
  const request = Object.create(req) as typeof req

  request.scope = new Proxy(scope, {
    get(target, property, receiver) {
      if (property !== "resolve") {
        return Reflect.get(target, property, receiver)
      }

      return (name: string, ...args: unknown[]) => {
        const service = (target.resolve as any)(name, ...args)
        if (name !== ContainerRegistrationKeys.QUERY) {
          return service
        }

        return new Proxy(service, {
          get(query, key, queryReceiver) {
            if (key !== "graph") {
              return Reflect.get(query, key, queryReceiver)
            }

            return (input: { entity: string }, options?: Record<string, unknown>) => {
              if (input.entity === "product_variant_inventory_items" || input.entity === "sales_channel_locations") {
                return query.graph(input, { ...options, cache: { enable: false } })
              }
              return query.graph(input, options)
            }
          },
        })
      }
    },
  })

  await getProducts(request, res)
}
