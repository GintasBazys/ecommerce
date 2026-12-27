import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import resetPasswordTokenHandler, { config } from "../handle-reset"

// `customer` is what the customer lookup finds for the email (src/lib/customer-locale.ts).
function setup(customer?: Record<string, unknown>) {
  const createNotifications = jest.fn()
  const cache = { set: jest.fn() }
  const graph = jest.fn(async ({ entity }: { entity: string }) => ({ data: entity === "customer" && customer ? [customer] : [] }))
  const services: Record<string, unknown> = {
    [ContainerRegistrationKeys.QUERY]: { graph },
    [Modules.NOTIFICATION]: { createNotifications },
    [Modules.CACHING]: cache,
    [ContainerRegistrationKeys.CONFIG_MODULE]: { admin: { path: "/app" } },
  }
  const container = { resolve: (key: string) => services[key] }
  const run = (actor_type: string, metadata?: Record<string, unknown>) =>
    resetPasswordTokenHandler({ event: { data: { entity_id: "a+b@example.com", token: "tok", actor_type, metadata } }, container } as never)
  return { createNotifications, cache, run }
}

describe("password reset subscriber", () => {
  const originalEnv = process.env

  beforeEach(() => {
    process.env = { ...originalEnv, STOREFRONT_URL: "https://shop.example.com", MEDUSA_BACKEND_URL: "https://api.example.com" }
  })

  afterAll(() => {
    process.env = originalEnv
  })

  it("listens to auth.password_reset", () => {
    expect(config.event).toBe("auth.password_reset")
  })

  it("emails customers a storefront reset link and remembers the token", async () => {
    const { createNotifications, cache, run } = setup()

    await run("customer")

    // Kept in the Caching Module for the link's 15 minutes, and not cleared by unrelated data changes.
    expect(cache.set).toHaveBeenCalledWith({
      key: expect.stringMatching(/^password-reset:[0-9a-f]{64}$/),
      data: { status: "active", expires_at: expect.any(Number) },
      ttl: 900,
      options: { autoInvalidate: false },
    })
    expect(createNotifications).toHaveBeenCalledWith([
      {
        to: "a+b@example.com",
        channel: "email",
        template: "password-reset",
        // Without the token itself.
        idempotency_key: expect.stringMatching(/^password-reset:[0-9a-f]{64}$/),
        data: { reset_url: "https://shop.example.com/reset-password?token=tok&email=a%2Bb%40example.com", locale: "en" },
      },
    ])
  })

  it("writes to customers in the language they signed up in, linking the Lithuanian reset page", async () => {
    const { createNotifications, run } = setup({ id: "cus_1", metadata: { locale: "lt-LT" } })

    await run("customer")

    expect(createNotifications.mock.calls[0][0][0].data).toEqual({
      reset_url: "https://shop.example.com/lt/slaptazodzio-atkurimas?token=tok&email=a%2Bb%40example.com",
      locale: "lt",
    })
  })

  it("prefers the language of the page the reset was asked from over the saved one", async () => {
    const { createNotifications, run } = setup({ id: "cus_1", metadata: { locale: "en-US" } })

    await run("customer", { locale: "lt-LT" })

    expect(createNotifications.mock.calls[0][0][0].data.locale).toBe("lt")
  })

  it("sends admin users to the admin's reset page", async () => {
    const { createNotifications, run } = setup()

    await run("user")

    expect(createNotifications.mock.calls[0][0][0].data.reset_url).toBe(
      "https://api.example.com/app/reset-password?token=tok&email=a%2Bb%40example.com"
    )
  })
})
