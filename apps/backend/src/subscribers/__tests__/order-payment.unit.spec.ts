import giftCardsPurchasedHandler, { config as giftCardsConfig } from "../gift-cards-purchased"
import orderPlacedHandler, { config as placedConfig } from "../order-placed"
import paymentRefundedHandler, { config as refundedConfig } from "../payment-refunded"
import returnRequestedHandler, { config as returnConfig } from "../return-requested"
import { waitForGiftCards } from "../../lib/gift-card-email"
import { assignReturnLocationWorkflow } from "../../workflows/review-return"
import { sendGiftCardNotificationWorkflow } from "../../workflows/send-gift-card-notification"
import { sendOrderConfirmationWorkflow } from "../../workflows/send-order-confirmation"
import { sendRefundNotificationWorkflow } from "../../workflows/send-refund-notification"
import { sendReturnNotificationWorkflow } from "../../workflows/send-return-notification"

jest.mock("../../lib/gift-card-email", () => ({ orderGiftCardFilters: jest.fn(), waitForGiftCards: jest.fn() }))
jest.mock("../../workflows/review-return", () => ({ assignReturnLocationWorkflow: jest.fn() }))
jest.mock("../../workflows/send-gift-card-notification", () => ({ sendGiftCardNotificationWorkflow: jest.fn() }))
jest.mock("../../workflows/send-order-confirmation", () => ({ sendOrderConfirmationWorkflow: jest.fn() }))
jest.mock("../../workflows/send-refund-notification", () => ({ sendRefundNotificationWorkflow: jest.fn() }))
jest.mock("../../workflows/send-return-notification", () => ({ sendReturnNotificationWorkflow: jest.fn() }))

const run = jest.fn()
const assignLocation = jest.fn()
const graph = jest.fn()
const logger = { warn: jest.fn(), error: jest.fn() }
const container = { resolve: (key: string) => (key === "logger" ? logger : { graph }) }
const call = (handler: (args: never) => Promise<void>, data: Record<string, unknown>) =>
  handler({ event: { data }, container } as never)

beforeEach(() => {
  jest.clearAllMocks()
  for (const workflow of [
    sendGiftCardNotificationWorkflow,
    sendOrderConfirmationWorkflow,
    sendRefundNotificationWorkflow,
    sendReturnNotificationWorkflow,
  ]) {
    jest.mocked(workflow).mockReturnValue({ run } as never)
  }
  assignLocation.mockReset()
  jest.mocked(assignReturnLocationWorkflow).mockReturnValue({ run: assignLocation } as never)
})

describe("order, refund and return subscribers", () => {
  it("listen to Medusa's order, refund and return events", () => {
    expect(placedConfig.event).toBe("order.placed")
    expect(giftCardsConfig.event).toBe("order.placed")
    expect(refundedConfig.event).toBe("payment.refunded")
    expect(returnConfig.event).toBe("order.return_requested")
  })

  it("confirms a placed order by email", async () => {
    await call(orderPlacedHandler, { id: "order_1" })

    expect(sendOrderConfirmationWorkflow).toHaveBeenCalledWith(container)
    expect(run).toHaveBeenCalledWith({ input: { id: "order_1" } })
  })

  it("emails the customer about a refund", async () => {
    await call(paymentRefundedHandler, { id: "pay_1" })

    expect(sendRefundNotificationWorkflow).toHaveBeenCalledWith(container)
    expect(run).toHaveBeenCalledWith({ input: { payment_id: "pay_1" } })
  })

  it("sets a requested return's location, and emails the customer even when that fails", async () => {
    assignLocation.mockRejectedValue(new Error("no location"))

    await call(returnRequestedHandler, { order_id: "order_1", return_id: "return_1" })

    expect(assignLocation).toHaveBeenCalledWith({ input: { return_id: "return_1" } })
    expect(logger.error).toHaveBeenCalled()
    expect(run).toHaveBeenCalledWith({ input: { return_id: "return_1", template: "return-requested" } })
  })
})

describe("gift card email subscriber", () => {
  const orderWith = (items: unknown[]) => graph.mockResolvedValue({ data: [{ id: "order_1", items }] })
  const giftCards = { quantity: 2, product: { is_giftcard: true } }

  it("does nothing for an order without gift cards", async () => {
    orderWith([{ quantity: 3, product: { is_giftcard: false } }, { quantity: 1, product: null }])

    await call(giftCardsPurchasedHandler, { id: "order_1" })

    expect(waitForGiftCards).not.toHaveBeenCalled()
    expect(run).not.toHaveBeenCalled()
  })

  it("waits for one card per unit, then emails the codes", async () => {
    orderWith([giftCards, { quantity: 3, product: { is_giftcard: false } }])
    jest.mocked(waitForGiftCards).mockResolvedValue([{ id: "gcard_1" }, { id: "gcard_2" }] as never)

    await call(giftCardsPurchasedHandler, { id: "order_1" })

    expect(waitForGiftCards).toHaveBeenCalledWith(expect.any(Function), 2)
    expect(run).toHaveBeenCalledWith({ input: { order_id: "order_1" } })
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it.each([
    [[{ id: "gcard_1" }], 1],
    [[], 0],
  ])("warns when cards are missing, and emails only when there are some (%#)", async (cards, emails) => {
    orderWith([giftCards])
    jest.mocked(waitForGiftCards).mockResolvedValue(cards as never)

    await call(giftCardsPurchasedHandler, { id: "order_1" })

    expect(logger.warn).toHaveBeenCalledTimes(1)
    expect(run).toHaveBeenCalledTimes(emails)
  })
})
