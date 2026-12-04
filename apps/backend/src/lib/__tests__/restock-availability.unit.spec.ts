/// <reference types="jest" />
import { restockAvailability } from "../restock-availability"

const variant = {
  id: "variant_1", title: "Large", manage_inventory: true, allow_backorder: false,
  product: { title: "Shirt", handle: "shirt", status: "published", sales_channels: [{ id: "channel_1" }] },
}

function containerFor(productVariant: unknown, quantity: number | null) {
  const graph = jest.fn(async ({ entity }: { entity: string }) => {
    if (entity === "product_variant") return { data: productVariant ? [productVariant] : [] }
    if (entity === "product_variant_inventory_items") return { data: quantity === null ? [] : [{ variant_id: "variant_1", required_quantity: 1, inventory: { location_levels: [{ location_id: "loc_1", available_quantity: quantity }] } }] }
    if (entity === "sales_channel_locations") return { data: [{ stock_location_id: "loc_1" }] }
    throw new Error(`Unexpected entity ${entity}`)
  })
  return { resolve: () => ({ graph }) } as any
}

describe("restock availability", () => {
  it("uses channel-specific inventory to distinguish sold out and available", async () => {
    expect(await restockAvailability(containerFor(variant, 0), "variant_1", "channel_1")).toMatchObject({ eligible: true, available: false })
    expect(await restockAvailability(containerFor(variant, 2), "variant_1", "channel_1")).toMatchObject({ eligible: true, available: true })
  })
  it("rejects unauthorized channels, unpublished products, backorders and missing inventory", async () => {
    expect(await restockAvailability(containerFor(variant, 0), "variant_1", "channel_2")).toEqual({ eligible: false })
    expect(await restockAvailability(containerFor({ ...variant, allow_backorder: true }, 0), "variant_1", "channel_1")).toEqual({ eligible: false })
    expect(await restockAvailability(containerFor({ ...variant, product: { ...variant.product, status: "draft" } }, 0), "variant_1", "channel_1")).toEqual({ eligible: false })
    expect(await restockAvailability(containerFor(variant, null), "variant_1", "channel_1")).toEqual({ eligible: false })
  })
  it("uses fresh variant, inventory and channel-location reads after stock changes", async () => {
    let quantity = 0
    const graph = jest.fn(async ({ entity }: { entity: string }, options: { cache?: { enable?: boolean } }) => {
      expect(options.cache?.enable).toBe(false)
      if (entity === "product_variant") return { data: [variant] }
      if (entity === "product_variant_inventory_items") return { data: [{ variant_id: "variant_1", required_quantity: 1, inventory: { location_levels: [{ location_id: "loc_1", available_quantity: quantity }] } }] }
      if (entity === "sales_channel_locations") return { data: [{ stock_location_id: "loc_1" }] }
      throw new Error(`Unexpected entity ${entity}`)
    })
    const container = { resolve: () => ({ graph }) } as any
    expect(await restockAvailability(container, "variant_1", "channel_1")).toMatchObject({ eligible: true, available: false })
    quantity = 4
    expect(await restockAvailability(container, "variant_1", "channel_1")).toMatchObject({ eligible: true, available: true })
  })
})
