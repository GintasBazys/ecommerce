import type { MiddlewareRoute } from "@medusajs/framework/http"

const LOGIN = "/auth/:actor_type/:auth_provider"

// The counts live as long as the module, so every test loads its own.
function loadGuards(): MiddlewareRoute[] {
  let routes: MiddlewareRoute[] = []
  jest.isolateModules(() => {
    routes = require("../emailpass-guard").emailpassGuardRoutes
  })
  return routes
}

describe("admin login attempts", () => {
  let routes: MiddlewareRoute[]

  // Sends a request without a password, which Medusa itself refuses, and answers its status, or "passed" when the guard
  // let it through to Medusa. No email is an admin's.
  async function attempt(ip: string, email: string, { path = "", field = "email", actor = "user" } = {}) {
    const guard = routes.find(({ matcher }) => matcher === `${LOGIN}${path}`)!.middlewares![0]!
    const container = {
      listProviderIdentities: async () => [],
      listInvites: async () => [],
      listUsers: async () => [{ id: "user_1" }],
    }
    const req = { ip, params: { actor_type: actor, auth_provider: "emailpass" }, headers: {}, body: { [field]: email }, scope: { resolve: () => container } }
    const headers: Record<string, unknown> = {}
    return new Promise((resolve) => {
      const answer = (status: number) => ({ json: () => resolve({ status, headers }) })
      const res = { setHeader: (name: string, value: unknown) => (headers[name] = value), status: answer, sendStatus: (status: number) => resolve({ status, headers }) }
      void guard(req as never, res as never, () => resolve("passed"))
    })
  }

  beforeEach(() => {
    routes = loadGuards()
  })

  it("stops one address after 20, whatever the emails and routes, and says when to try again", async () => {
    for (let i = 0; i < 19; i++) {
      expect(await attempt("203.0.113.7", `user${i}@example.com`)).toBe("passed")
    }
    expect(await attempt("203.0.113.7", "a@example.com", { path: "/reset-password", field: "identifier" })).toMatchObject({ status: 201 })

    expect(await attempt("203.0.113.7", "a@example.com")).toEqual({ status: 429, headers: { "Retry-After": 900 } })
    expect(await attempt("203.0.113.7", "a@example.com", { path: "/register" })).toMatchObject({ status: 429 })
    expect(await attempt("198.51.100.9", "a@example.com")).toBe("passed")
  })

  it("stops guesses for one email that come from many addresses", async () => {
    for (let i = 0; i < 100; i++) {
      expect(await attempt(`203.0.113.${i}`, "admin@example.com")).toBe("passed")
    }

    expect(await attempt("198.51.100.9", "Admin@example.com")).toMatchObject({ status: 429 })
    expect(await attempt("198.51.100.9", "other@example.com")).toBe("passed")
  })

  it("doesn't count customers' logins, which all come from the storefront's address", async () => {
    const secret = process.env.STOREFRONT_PROXY_SECRET
    delete process.env.STOREFRONT_PROXY_SECRET
    try {
      for (let i = 0; i < 30; i++) {
        expect(await attempt("172.18.0.5", "shopper@example.com", { actor: "customer" })).toBe("passed")
      }
    } finally {
      if (secret !== undefined) {
        process.env.STOREFRONT_PROXY_SECRET = secret
      }
    }
  })
})
