import { buildGiftCardEmail, purchasedGiftCards, waitForGiftCards } from "../gift-card-email"

const order = {
  id: "order_1",
  display_id: 71,
  email: "ada@example.com",
  currency_code: "eur",
  customer: null,
  shipping_address: { first_name: "Ada" },
}

describe("buildGiftCardEmail", () => {
  it("lists the order's gift cards in the order they were created", () => {
    expect(
      buildGiftCardEmail(order, [
        { code: "GIFT-BBBB", value: "25", currency_code: "eur", expires_at: new Date("2027-12-12T00:00:00.000Z"), created_at: "2026-12-12T10:00:02.000Z" },
        null,
        { code: "GIFT-AAAA", value: 50, currency_code: null, expires_at: null, created_at: "2026-12-12T10:00:01.000Z" },
      ])
    ).toEqual({
      to: "ada@example.com",
      template: "gift-card",
      idempotency_key: "gift-card/order_1",
      data: {
        order: { id: "order_1", display_id: 71, currency_code: "eur" },
        customer_name: "Ada",
        locale: "en",
        gift_cards: [
          { code: "GIFT-AAAA", value: 50, currency_code: "eur", expires_at: null },
          { code: "GIFT-BBBB", value: 25, currency_code: "eur", expires_at: "2027-12-12T00:00:00.000Z" },
        ],
      },
    })
  })

  it("returns null without gift cards, an order or an email", () => {
    expect(buildGiftCardEmail(order, [])).toBeNull()
    expect(buildGiftCardEmail(order, [{ code: null, value: 10 }])).toBeNull()
    expect(buildGiftCardEmail(null, [{ code: "GIFT-AAAA", value: 10 }])).toBeNull()
    expect(buildGiftCardEmail({ ...order, email: " " }, [{ code: "GIFT-AAAA", value: 10 }])).toBeNull()
  })
})

describe("purchasedGiftCards", () => {
  const card = (id: string, line_item_id: string | null, second: number) => ({ id, line_item_id, created_at: new Date(second * 1000) })

  it("leaves out a second set created for the same order lines", () => {
    const bought = { ...order, items: [{ id: "item_1", quantity: 2 }, { id: "item_2", quantity: "1" }] }
    const cards = [card("f", "item_2", 6), card("a", "item_1", 1), card("b", "item_1", 2), card("c", "item_2", 3), card("d", "item_1", 4), card("e", "item_1", 5)]

    expect(purchasedGiftCards(bought, cards).map(({ id }) => id)).toEqual(["a", "b", "c"])
  })

  it("keeps cards that name no line of the order", () => {
    expect(purchasedGiftCards({ ...order, items: [{ id: "item_1", quantity: 1 }] }, [card("a", null, 1), card("b", "item_9", 2)])).toHaveLength(2)
  })
})

describe("waitForGiftCards", () => {
  it("reads until the expected number of cards exist", async () => {
    const read = jest.fn().mockResolvedValueOnce([]).mockResolvedValueOnce(["a"]).mockResolvedValue(["a", "b"])

    await expect(waitForGiftCards(read, 2, { delayMs: 0 })).resolves.toEqual(["a", "b"])
    expect(read).toHaveBeenCalledTimes(3)
  })

  it("returns what it found when the attempts run out", async () => {
    const read = jest.fn().mockResolvedValue(["a"])

    await expect(waitForGiftCards(read, 3, { attempts: 4, delayMs: 0 })).resolves.toEqual(["a"])
    expect(read).toHaveBeenCalledTimes(4)
  })
})
