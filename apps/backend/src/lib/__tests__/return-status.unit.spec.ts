import { isHttpUrl } from "../http-url"
import { readReturnMetadata, shipByDate, toStoreOrderReturns } from "../return-status"

describe("return metadata", () => {
  it("reads only the known string keys", () => {
    expect(readReturnMetadata({ label_url: "https://x/label.pdf", decline_reason: 5, other: "x" })).toEqual({
      label_url: "https://x/label.pdf",
      label_sent_at: undefined,
      ship_by: undefined,
      declined_at: undefined,
      decline_reason: undefined,
      canceled_by_customer_at: undefined,
    })
    expect(readReturnMetadata(null).label_url).toBeUndefined()
  })

  it("accepts only http(s) label links", () => {
    expect(isHttpUrl("https://shop.example/static/label.pdf")).toBe(true)
    expect(isHttpUrl("javascript:alert(1)")).toBe(false)
    expect(isHttpUrl("not a url")).toBe(false)
    expect(isHttpUrl(42)).toBe(false)
  })

  it("gives customers 14 days to ship", () => {
    expect(shipByDate(new Date("2026-12-01T10:00:00.000Z"))).toBe("2026-12-15T10:00:00.000Z")
  })
})

describe("toStoreOrderReturns", () => {
  it("shapes each return for the storefront, newest request first", () => {
    const returns = toStoreOrderReturns([
      {
        id: "return_old",
        status: "canceled",
        requested_at: new Date("2026-12-01T10:00:00.000Z"),
        canceled_at: "2026-12-02T10:00:00.000Z",
        metadata: { declined_at: "2026-12-02T10:00:00.000Z", decline_reason: "Used" },
        items: [{ item_id: "item_1", quantity: "2" }, null],
      },
      {
        id: "return_new",
        display_id: 2,
        status: "requested",
        requested_at: "2026-12-05T10:00:00.000Z",
        metadata: { label_url: "https://example.com/l.pdf", canceled_by_customer_at: "" },
        items: null,
      },
    ])

    expect(returns.map((entry) => entry.id)).toEqual(["return_new", "return_old"])
    expect(returns[0]).toMatchObject({ display_id: 2, label_url: "https://example.com/l.pdf", canceled_by_customer: false, items: [] })
    expect(returns[1]).toMatchObject({
      display_id: null,
      requested_at: "2026-12-01T10:00:00.000Z",
      canceled_at: "2026-12-02T10:00:00.000Z",
      received_at: null,
      decline_reason: "Used",
      items: [{ item_id: "item_1", quantity: 2, received_quantity: 0 }],
    })
  })
})
