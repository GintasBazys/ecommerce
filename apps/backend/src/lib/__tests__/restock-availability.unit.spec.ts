/// <reference types="jest" />
import { MedusaContainer } from "@medusajs/framework/types"
import { getRestockVariants } from "../restock-availability"

const variant = {
  id: "variant_1", title: "Large", manage_inventory: true, allow_backorder: false,
  product: { title: "Shirt", handle: "shirt", status: "published", sales_channels: [{ id: "channel_1" }] },
}

function containerFor(variants: unknown[], quantities: Record<string, number>) {
  const graph = jest.fn(async ({ entity }: { entity: string }, options?: { cache?: { enable?: boolean } }) => {
    expect(options?.cache?.enable).toBe(false)
    if (entity === "product_variant") return { data: variants }
    if (entity === "product_variant_inventory_items") {
      return { data: Object.entries(quantities).map(([variant_id, available_quantity]) => ({ variant_id, required_quantity: 1, inventory: { location_levels: [{ location_id: "loc_1", available_quantity }] } })) }
    }
    if (entity === "sales_channel_locations") return { data: [{ stock_location_id: "loc_1" }] }
    throw new Error(`Unexpected entity ${entity}`)
  })
  return { container: { resolve: () => ({ graph }) } as unknown as MedusaContainer, graph }
}

describe("getRestockVariants", () => {
  it("uses fresh channel-specific inventory to distinguish sold out and available variants in one lookup", async () => {
    const { container, graph } = containerFor([variant, { ...variant, id: "variant_2", title: "Small" }], { variant_1: 0, variant_2: 3 })
    const result = await getRestockVariants(container, "channel_1", ["variant_1", "variant_2"])
    expect(result.get("variant_1")).toEqual({ id: "variant_1", title: "Large", product: { title: "Shirt", handle: "shirt" }, available: false })
    expect(result.get("variant_2")).toMatchObject({ available: true })
    expect(graph).toHaveBeenCalledTimes(3)
  })

  it("omits unauthorized channels, unpublished products, backorders and variants without inventory", async () => {
    expect((await getRestockVariants(containerFor([variant], { variant_1: 0 }).container, "channel_2", ["variant_1"])).size).toBe(0)
    expect((await getRestockVariants(containerFor([{ ...variant, allow_backorder: true }], { variant_1: 0 }).container, "channel_1", ["variant_1"])).size).toBe(0)
    expect((await getRestockVariants(containerFor([{ ...variant, product: { ...variant.product, status: "draft" } }], { variant_1: 0 }).container, "channel_1", ["variant_1"])).size).toBe(0)
    expect((await getRestockVariants(containerFor([variant], {}).container, "channel_1", ["variant_1"])).size).toBe(0)
  })

  it("skips the lookup for an empty variant list", async () => {
    const { container, graph } = containerFor([], {})
    expect((await getRestockVariants(container, "channel_1", [])).size).toBe(0)
    expect(graph).not.toHaveBeenCalled()
  })
})
