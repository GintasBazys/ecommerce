import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { GET } from "../route"

describe("GET /store/products/bestselling", () => {
  it("ranks only the products the store may show", async () => {
    const graph = jest.fn(async ({ entity }: { entity: string; filters?: unknown }) => {
      if (entity === "region") {
        return { data: [{ id: "reg_1", currency_code: "eur" }] }
      }
      return { data: [{ id: "prod_1" }, { id: "prod_2" }] }
    })
    const raw = jest.fn(async (_sql: string, _bindings: unknown[]) => ({
      rows: [
        { product_id: "prod_2", quantity_sold: "5", total_count: "2" },
        { product_id: "prod_1", quantity_sold: "3", total_count: "2" },
      ],
    }))
    const services: Record<string, unknown> = {
      [ContainerRegistrationKeys.QUERY]: { graph },
      [ContainerRegistrationKeys.PG_CONNECTION]: { raw },
    }
    const json = jest.fn()
    const req = {
      scope: { resolve: (key: string) => services[key] },
      query: { region_id: "reg_1", limit: "10", offset: "5" },
      publishable_key_context: { sales_channel_ids: ["sc_1"] },
    }

    await GET(req as never, { json } as never)

    expect(graph.mock.calls[0]?.[0]).toMatchObject({
      entity: "product",
      filters: { status: "published", sales_channels: { id: ["sc_1"] } },
    })
    expect(raw.mock.calls[0]?.[1]).toEqual([["prod_1", "prod_2"], 10, 5])
    expect(json).toHaveBeenCalledWith({
      products: [
        { id: "prod_2", quantity_sold: 5 },
        { id: "prod_1", quantity_sold: 3 },
      ],
      count: 2,
      limit: 10,
      offset: 5,
    })
  })
})
