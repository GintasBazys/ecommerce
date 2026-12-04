import { GET } from "../route"

describe("store product availability", () => {
  it("reads current inventory for the selected sales channel on each product request", async () => {
    let available = 4
    const graph = jest.fn(async (input, options) => {
      if (input.entity === "product") {
        return {
          data: [{ id: "prod_1", variants: [{ id: "variant_1", manage_inventory: true }] }],
          metadata: { count: 1, skip: 0, take: 50 },
        }
      }
      expect(options.cache.enable).toBe(false)
      if (input.entity === "sales_channel_locations") {
        expect(input.filters.sales_channel_id).toBe("channel_1")
        return { data: [{ stock_location_id: "location_1" }] }
      }
      if (input.entity === "product_variant_inventory_items") {
        return { data: [{
          variant_id: "variant_1",
          required_quantity: 1,
          inventory: { location_levels: [
            { location_id: "location_1", available_quantity: available },
            { location_id: "other_location", available_quantity: 20 },
          ] },
        }] }
      }
      throw new Error(`Unexpected entity ${input.entity}`)
    })
    const scope = { resolve: jest.fn(() => ({ graph })) }
    const response = { json: jest.fn() }
    const request = () => ({
      scope,
      queryConfig: { fields: ["id", "variants.id", "variants.inventory_quantity"], pagination: {} },
      filterableFields: { handle: "shirtsasddas" },
      validatedQuery: {},
      publishable_key_context: { sales_channel_ids: ["channel_1"] },
    })

    await GET(request() as any, response as any)
    expect(response.json.mock.calls[0][0].products[0].variants[0].inventory_quantity).toBe(4)

    available = 2
    await GET(request() as any, response as any)
    expect(response.json.mock.calls[1][0].products[0].variants[0].inventory_quantity).toBe(2)
    expect(response.json.mock.calls[1][0].count).toBe(1)
  })
})
