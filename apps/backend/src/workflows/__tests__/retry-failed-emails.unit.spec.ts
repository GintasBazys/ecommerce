import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { isDue, retryFailedEmails } from "../retry-failed-emails"
import { invoiceAttachment } from "../steps/create-invoice-attachment"

jest.mock("../steps/create-invoice-attachment", () => ({ invoiceAttachment: jest.fn() }))

const NOW = Date.parse("2026-12-10T12:00:00.000Z")
const minutesAgo = (minutes: number) => new Date(NOW - minutes * 60 * 1000)

const notification = (overrides: Record<string, unknown> = {}) => ({
  id: "noti_1",
  to: "ada@example.com",
  channel: "email",
  template: "gift-card",
  data: { gift_cards: [] },
  provider_data: null,
  idempotency_key: "gift-card/order_1",
  status: "failure",
  created_at: minutesAgo(6),
  updated_at: minutesAgo(6),
  ...overrides,
})

function setup(...notifications: ReturnType<typeof notification>[]) {
  const graph = jest.fn().mockResolvedValue({ data: notifications })
  const notificationModule = { updateNotifications: jest.fn(), createNotifications: jest.fn() }
  const logger = { error: jest.fn() }
  const services: Record<string, unknown> = {
    [ContainerRegistrationKeys.QUERY]: { graph },
    [ContainerRegistrationKeys.LOGGER]: logger,
    [Modules.NOTIFICATION]: notificationModule,
  }
  return { graph, logger, ...notificationModule, run: () => retryFailedEmails({ resolve: (key: string) => services[key] } as never) }
}

describe("retrying failed emails", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW })
  })
  afterEach(() => jest.useRealTimers())

  it("waits twice as long after each attempt", () => {
    const due = (retries: number, minutes: number) => isDue(notification({ provider_data: { retries }, updated_at: minutesAgo(minutes) }) as never, NOW)

    expect([due(0, 4), due(0, 5), due(1, 9), due(1, 10), due(4, 79), due(4, 80)]).toEqual([false, true, false, true, false, true])
  })

  it("leaves an email that is being sent alone until it must have been abandoned", () => {
    const due = (minutes: number) => isDue(notification({ status: "pending", updated_at: minutesAgo(minutes) }) as never, NOW)

    expect([due(9), due(10)]).toEqual([false, true])
  })

  it("drops password resets whose link has expired", () => {
    const due = (minutes: number) => isDue(notification({ template: "password-reset", created_at: minutesAgo(minutes) }) as never, NOW)

    expect([due(14), due(15)]).toEqual([true, false])
  })

  it("sends the same email with the same key, counting the attempt first", async () => {
    const { graph, updateNotifications, createNotifications, run } = setup(notification({ provider_data: { retries: 0 }, status: "pending", updated_at: minutesAgo(11) }))

    await expect(run()).resolves.toEqual({ retried: 1, failed: 0 })

    expect(graph.mock.calls[0][0].filters).toMatchObject({ channel: "email", idempotency_key: { $ne: null }, created_at: { $gte: minutesAgo(23 * 60) } })
    expect(updateNotifications).toHaveBeenCalledWith({ id: "noti_1", status: "failure", provider_data: { retries: 1 } })
    expect(createNotifications).toHaveBeenCalledWith([
      { to: "ada@example.com", channel: "email", template: "gift-card", data: { gift_cards: [] }, idempotency_key: "gift-card/order_1" },
    ])
    expect(updateNotifications.mock.invocationCallOrder[0]).toBeLessThan(createNotifications.mock.invocationCallOrder[0])
  })

  it("attaches the invoice to an order confirmation again, since Medusa doesn't keep it", async () => {
    const attachment = { filename: "invoice-order_1.pdf", content: "JVBERi0=" }
    jest.mocked(invoiceAttachment).mockResolvedValue(attachment)
    const data = { order: { id: "order_1" }, invoice_attached: true }
    const { createNotifications, run } = setup(
      notification({ template: "order-placed", data }),
      // Its invoice couldn't be made, and the email says so.
      notification({ template: "order-placed", data: { ...data, invoice_attached: false } })
    )

    await run()

    expect(invoiceAttachment).toHaveBeenCalledTimes(1)
    expect(invoiceAttachment).toHaveBeenCalledWith(expect.anything(), { order_id: "order_1" })
    expect(createNotifications.mock.calls.map(([[sent]]) => [sent.data.invoice_attached, sent.attachments])).toEqual([
      [true, [attachment]],
      [false, undefined],
    ])
  })

  it("goes on with the next email when one fails again", async () => {
    const { createNotifications, logger, run } = setup(notification(), notification({ id: "noti_2" }))
    createNotifications.mockRejectedValueOnce(new Error("Resend is down"))

    await expect(run()).resolves.toEqual({ retried: 2, failed: 1 })
    expect(logger.error).toHaveBeenCalledTimes(1)
  })
})
