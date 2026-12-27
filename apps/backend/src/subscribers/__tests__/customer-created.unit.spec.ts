import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import customerCreatedHandler, { config } from "../customer-created"

function setup(customer: Record<string, unknown> | undefined) {
  const createNotifications = jest.fn()
  const logger = { error: jest.fn() }
  const services: Record<string, unknown> = {
    [ContainerRegistrationKeys.QUERY]: { graph: jest.fn().mockResolvedValue({ data: customer ? [customer] : [] }) },
    [ContainerRegistrationKeys.LOGGER]: logger,
    [ContainerRegistrationKeys.CONFIG_MODULE]: { admin: {} },
    [Modules.NOTIFICATION]: { createNotifications },
  }
  const container = { resolve: (key: string) => services[key] }
  const run = () => customerCreatedHandler({ event: { data: { id: "cus_1" } }, container } as never)
  return { createNotifications, logger, run }
}

describe("customer created subscriber", () => {
  const originalEnv = process.env

  beforeEach(() => {
    process.env = { ...originalEnv, STOREFRONT_URL: "https://shop.example.com/" }
  })

  afterAll(() => {
    process.env = originalEnv
  })

  it("listens to customer.created", () => {
    expect(config.event).toBe("customer.created")
  })

  it("sends a welcome email to a customer who registered", async () => {
    const { createNotifications, run } = setup({ id: "cus_1", email: "ada@example.com", first_name: "Ada", has_account: true })

    await run()

    expect(createNotifications).toHaveBeenCalledWith([
      {
        to: "ada@example.com",
        channel: "email",
        template: "customer-welcome",
        idempotency_key: "customer-welcome/cus_1",
        data: { first_name: "Ada", locale: "en" },
      },
    ])
  })

  it("welcomes a customer in the language they signed up in", async () => {
    const { createNotifications, run } = setup({ id: "cus_1", email: "ada@example.com", first_name: "Ada", has_account: true, metadata: { locale: "lt-LT" } })

    await run()

    expect(createNotifications.mock.calls[0][0][0].data).toEqual({ first_name: "Ada", locale: "lt" })
  })

  it("skips customers without an account", async () => {
    const { createNotifications, run } = setup({ id: "cus_1", email: "guest@example.com", has_account: false })

    await run()

    expect(createNotifications).not.toHaveBeenCalled()
  })

  it("logs instead of throwing when the email cannot be sent", async () => {
    const { createNotifications, logger, run } = setup({ id: "cus_1", email: "ada@example.com", has_account: true })
    createNotifications.mockRejectedValue(new Error("resend down"))

    await expect(run()).resolves.toBeUndefined()
    expect(logger.error).toHaveBeenCalled()
  })
})
