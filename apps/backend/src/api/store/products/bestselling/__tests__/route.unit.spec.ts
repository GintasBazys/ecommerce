import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { GET } from "../route"

type GraphArgs = { entity: string; filters?: { id?: string[] } }

// Sold, best first. prod_hidden is a draft or in another sales channel, so query.graph never returns it.
const SOLD = [
  { product_id: "prod_hidden", quantity_sold: "9" },
  { product_id: "prod_2", quantity_sold: "5" },
  { product_id: "prod_1", quantity_sold: "3" },
  { product_id: "prod_3", quantity_sold: "1" },
]
const VISIBLE = ["prod_1", "prod_2", "prod_3"]

describe("GET /store/products/bestselling", () => {
  const get = async (page: { limit: string; offset: string }) => {
    const graph = jest.fn(async ({ entity, filters }: GraphArgs) => ({
      data: entity === "region" ? [{ id: "reg_1", currency_code: "eur" }] : VISIBLE.filter((id) => filters?.id?.includes(id)).map((id) => ({ id })),
    }))
    const services: Record<string, unknown> = {
      [ContainerRegistrationKeys.QUERY]: { graph },
      [ContainerRegistrationKeys.PG_CONNECTION]: { raw: async () => ({ rows: SOLD }) },
    }
    const json = jest.fn()
    const req = {
      scope: { resolve: (key: string) => services[key] },
      query: { region_id: "reg_1", ...page },
      publishable_key_context: { sales_channel_ids: ["sc_1"] },
    }

    await GET(req as never, { json } as never)

    return { graph, answer: json.mock.calls[0]?.[0] }
  }

  it("ranks and counts only the products the store may show", async () => {
    const { graph, answer } = await get({ limit: "2", offset: "0" })

    expect(graph.mock.calls.map(([args]) => args).find(({ entity }) => entity === "product")).toMatchObject({
      filters: { status: "published", sales_channels: { id: ["sc_1"] } },
    })
    expect(answer).toEqual({
      products: [
        { id: "prod_2", quantity_sold: 5 },
        { id: "prod_1", quantity_sold: 3 },
      ],
      count: 3,
      limit: 2,
      offset: 0,
    })
  })

  it("pages through them, and keeps the count past the last page", async () => {
    expect((await get({ limit: "2", offset: "2" })).answer).toEqual({ products: [{ id: "prod_3", quantity_sold: 1 }], count: 3, limit: 2, offset: 2 })
    expect((await get({ limit: "2", offset: "4" })).answer).toEqual({ products: [], count: 3, limit: 2, offset: 4 })
  })
})
