import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import resetPasswordTokenHandler, { config } from "../handle-reset"

function setup() {
  const createNotifications = jest.fn()
  const cache = { set: jest.fn() }
  const services: Record<string, unknown> = {
    [Modules.NOTIFICATION]: { createNotifications },
    [Modules.CACHE]: cache,
    [ContainerRegistrationKeys.CONFIG_MODULE]: { admin: { path: "/app" } },
  }
  const container = { resolve: (key: string) => services[key] }
  const run = (actor_type: string) =>
    resetPasswordTokenHandler({ event: { data: { entity_id: "a+b@example.com", token: "tok", actor_type } }, container } as never)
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

    expect(cache.set).toHaveBeenCalled()
    expect(createNotifications).toHaveBeenCalledWith([
      {
        to: "a+b@example.com",
        channel: "email",
        template: "password-reset",
        data: { reset_url: "https://shop.example.com/reset-password?token=tok&email=a%2Bb%40example.com" },
      },
    ])
  })

  it("sends admin users to the admin's reset page", async () => {
    const { createNotifications, run } = setup()

    await run("user")

    expect(createNotifications.mock.calls[0][0][0].data.reset_url).toBe(
      "https://api.example.com/app/reset-password?token=tok&email=a%2Bb%40example.com"
    )
  })
})
