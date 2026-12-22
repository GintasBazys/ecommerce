import type { Server } from "node:http"
import type { AddressInfo } from "node:net"
import path from "node:path"
import { Modules } from "@medusajs/framework/utils"

import { STOREFRONT_PROXY_SECRET_HEADER } from "../../lib/storefront-proxy"
import middlewares from "../middlewares"

// Medusa's own Express and route order, so paths are matched as in production.
const medusaHttp = require.resolve("@medusajs/framework/http")
const express = jest.requireActual(require.resolve("express", { paths: [medusaHttp] }))
const { RoutesSorter } = jest.requireActual(path.join(path.dirname(medusaHttp), "routes-sorter"))

// The Medusa routes behind the guards, with their paths as Medusa has them.
const MEDUSA_ROUTES = [
  "/auth/:actor_type/:auth_provider",
  "/auth/:actor_type/:auth_provider/register",
  "/auth/:actor_type/:auth_provider/reset-password",
  "/auth/:actor_type/:auth_provider/update",
  "/store/orders/:id/transfer/request",
  "/store/orders/:id/transfer/accept",
  "/store/orders/:id/transfer/decline",
  "/store/orders/:id/transfer/cancel",
]

const SECRET = "secret-value"
const LOGIN = { email: "ada@example.com", password: "right-password" }

// ada@example.com is a customer, admin@example.com an admin; invited@example.com has a pending invite and
// expired@example.com an expired one.
let hasUsers = true
const services: Record<string, unknown> = {
  [Modules.AUTH]: {
    listProviderIdentities: async ({ entity_id }: { entity_id: string }) =>
      ["ada@example.com", "admin@example.com"].includes(entity_id) ? [{ auth_identity_id: entity_id }] : [],
    retrieveAuthIdentity: async (id: string) => ({ app_metadata: id === "admin@example.com" ? { user_id: "user_1" } : { customer_id: "cus_1" } }),
  },
  [Modules.USER]: {
    listInvites: async ({ email }: { email: string }) => {
      const expires_at = new Date(Date.now() + (email === "expired@example.com" ? -1000 : 1000 * 60))
      return ["invited@example.com", "expired@example.com"].includes(email) ? [{ id: "invite_1", accepted: false, expires_at }] : []
    },
    listUsers: async () => (hasUsers ? [{ id: "user_1" }] : []),
  },
}

describe("storefront-only routes", () => {
  const env = { ...process.env }
  let server: Server
  let baseUrl: string

  beforeAll(async () => {
    process.env.STOREFRONT_PROXY_SECRET = SECRET

    const app = express()
    app.use(express.json())
    app.use((req: { scope: unknown }, _res: unknown, next: () => void) => {
      req.scope = { resolve: (key: string) => services[key] }
      next()
    })
    const guards = (middlewares.routes ?? []).filter(
      ({ matcher, methods, middlewares: handlers }) => /^\/(auth|store\/orders)\//.test(String(matcher)) && methods && handlers?.length === 1
    )
    // Stands in for Medusa's routes: answers with the body it was given.
    const reached = (req: { body?: unknown }, res: { json: (body: unknown) => void }) => res.json({ reached: true, body: req.body })
    const routes = MEDUSA_ROUTES.map((matcher) => ({ matcher, methods: ["GET", "POST"], middlewares: [reached] }))

    // As Medusa registers them: guards and routes sorted together, each with router[method](matcher, handler).
    for (const { matcher, methods, middlewares: handlers } of new RoutesSorter([...guards, ...routes]).sort()) {
      for (const method of methods) {
        app[method.toLowerCase()](matcher, handlers[0])
      }
    }

    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", resolve)
    })
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })

  afterAll(async () => {
    process.env = env
    await new Promise((resolve) => server.close(resolve))
  })

  beforeEach(() => {
    hasUsers = true
  })

  const call = async (path: string, { body = LOGIN, headers = {} }: { body?: object; headers?: Record<string, string> } = {}) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    })
    const text = await response.text()
    return { status: response.status, json: text.startsWith("{") ? JSON.parse(text) : null }
  }

  it.each([
    "/auth/customer/emailpass",
    "/auth/customer/%65mailpass",
    "/auth/%63ustomer/emailpass",
    "/auth/customer/emailpass/",
    "/auth/customer/%65mailpass/register",
    "/auth/customer/%65mailpass/reset-password",
    "/auth/customer/%65mailpass/update",
    "/auth/nosuchactor/emailpass",
    "/store/orders/order_1/transfer/request",
    "/store/orders/order_1/transfer/accept",
    "/store/orders/order_1/transfer/decline",
    "/store/orders/order_1/transfer/cancel",
  ])("refuses %s without the storefront's secret", async (path) => {
    expect((await call(path)).status).toBe(403)
    expect((await call(path, { headers: { [STOREFRONT_PROXY_SECRET_HEADER]: SECRET } })).json).toEqual({ reached: true, body: LOGIN })
  })

  it("refuses a login sent as GET", async () => {
    expect((await fetch(`${baseUrl}/auth/customer/emailpass`)).status).toBe(403)
  })

  it("leaves social sign-in alone", async () => {
    expect((await call("/auth/customer/google")).json.reached).toBe(true)
  })

  describe("on the admin's routes", () => {
    it.each(["/auth/user/emailpass", "/auth/%75ser/%65mailpass"])("lets admins and invited people use %s", async (path) => {
      for (const email of ["admin@example.com", "invited@example.com"]) {
        const body = { email, password: "right-password" }
        expect((await call(path, { body })).json).toEqual({ reached: true, body })
      }
    })

    it("lets invited people register", async () => {
      const body = { email: "invited@example.com", password: "new-password" }
      expect((await call("/auth/user/emailpass/register", { body })).json).toEqual({ reached: true, body })
    })

    it("answers an admin's email as it answers a stranger's", async () => {
      const register = (email: string) => call("/auth/user/emailpass/register", { body: { email, password: "guess" } })
      const admin = await register("admin@example.com")
      expect(admin.status).toBe(401)
      expect(admin).toEqual(await register("stranger@example.com"))

      // Medusa answers these itself, before it looks the email up.
      for (const body of [{ email: "stranger@example.com" }, { email: "stranger@example.com", password: "" }, { email: "stranger@example.com", password: 1 }]) {
        expect((await call("/auth/user/emailpass", { body })).json).toEqual({ reached: true, body })
      }
    })

    it("lets the first admin sign up", async () => {
      hasUsers = false
      expect((await call("/auth/user/emailpass/register")).json).toEqual({ reached: true, body: LOGIN })
    })

    it("never tries a customer's password", async () => {
      const { json } = await call("/auth/user/emailpass")

      expect(json.body.email).toBe(LOGIN.email)
      expect(json.body.password).not.toBe(LOGIN.password)
    })

    it("does not register or email anyone else", async () => {
      expect((await call("/auth/user/emailpass/register")).status).toBe(401)
      expect((await call("/auth/user/emailpass/register", { body: { email: "expired@example.com", password: "x" } })).status).toBe(401)
      expect(await call("/auth/user/emailpass/reset-password", { body: { identifier: LOGIN.email } })).toEqual({ status: 201, json: null })
      expect((await call("/auth/user/emailpass/reset-password", { body: { identifier: "admin@example.com" } })).json.reached).toBe(true)
    })
  })
})
