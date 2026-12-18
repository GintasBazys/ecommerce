/// <reference types="jest" />
import { customerEmailLocale } from "../customer-locale"

type Row = Record<string, unknown>

// A container whose query returns `customers` for the customer lookup and `orders` for the latest-order lookup.
function containerWith(customers: Row[], orders: Row[] = []) {
  const graph = jest.fn(({ entity }: { entity: string }) => Promise.resolve({ data: entity === "customer" ? customers : orders }))
  return { container: { resolve: () => ({ graph }) } as never, graph }
}

describe("customerEmailLocale", () => {
  it("uses the language the customer signed up in", async () => {
    const { container, graph } = containerWith([{ id: "cus_1", metadata: { locale: "lt-LT" } }], [{ locale: "en-US" }])

    await expect(customerEmailLocale(container, { id: "cus_1" })).resolves.toBe("lt")
    expect(graph).toHaveBeenCalledTimes(1)
  })

  it("falls back to the language of the customer's latest order", async () => {
    const { container, graph } = containerWith([{ id: "cus_1", metadata: {} }], [{ locale: "lt-LT" }])

    await expect(customerEmailLocale(container, { email: "shopper@example.test" })).resolves.toBe("lt")
    expect(graph).toHaveBeenLastCalledWith(expect.objectContaining({
      entity: "order",
      filters: { customer_id: "cus_1" },
      pagination: { take: 1, order: { created_at: "DESC" } },
    }))
  })

  it("is English without a saved language or orders, and for an unknown customer", async () => {
    await expect(customerEmailLocale(containerWith([{ id: "cus_1", metadata: null }]).container, { id: "cus_1" })).resolves.toBe("en")
    await expect(customerEmailLocale(containerWith([]).container, { id: "cus_x" })).resolves.toBe("en")
  })

  it("is English for a language the shop does not speak", async () => {
    const { container } = containerWith([{ id: "cus_1", metadata: { locale: "de-DE" } }])

    await expect(customerEmailLocale(container, { id: "cus_1" })).resolves.toBe("en")
  })
})
