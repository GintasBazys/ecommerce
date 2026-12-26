import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"

import { STOREFRONT_PROXY_SECRET_HEADER } from "../../src/lib/storefront-proxy"

// Includes running every migration, which takes 10 seconds on an idle laptop and over a minute on a busy machine.
jest.setTimeout(3 * 60 * 1000)

// Starts the whole server on a new, migrated database. Keep every HTTP test in this file: Medusa's modules fail to
// load when a second file starts another server in the same Jest process, and starting it is most of the run time.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    const send = (method: string, url: string, data: object | undefined, headers: Record<string, string>) =>
      api.request({ method, url, data, headers, validateStatus: () => true })

    it("answers its health check", async () => {
      const response = await api.get("/health")

      expect(response.status).toBe(200)
    })

    // The unit test checks the guard; this one checks that Medusa's router runs it in front of the real routes.
    it("refuses storefront-only routes without the storefront's secret", async () => {
      const key = await getContainer()
        .resolve(Modules.API_KEY)
        .createApiKeys({ title: "Test", type: "publishable", created_by: "test" })
      const publishableKey = { "x-publishable-api-key": key.token }

      // Medusa checks a body before our guard runs, so these are valid ones. Of the order transfer routes, /request
      // is left out: it asks for a signed-in customer first.
      const returnRequest = { order_id: "order_1", items: [{ id: "item_1", quantity: 1 }], return_shipping: { option_id: "so_1" } }
      const routes: [string, string, object?][] = [
        ["GET", "/store/orders/order_1"],
        ["GET", "/store/orders/order_1/invoices"],
        ["POST", "/store/orders/order_1/transfer/accept", { token: "token" }],
        ["POST", "/store/returns", returnRequest],
        ["POST", "/store/restock-requests", {}],
        ["POST", "/auth/customer/emailpass", {}],
        ["POST", "/auth/customer/%65mailpass", {}],
      ]

      for (const [method, url, data] of routes) {
        const refused = await send(method, url, data, publishableKey)
        expect([url, refused.status, refused.data]).toEqual([url, 403, { type: "not_allowed", message: "Forbidden" }])

        // With the secret, Medusa's own checks answer instead (400, 401, 404 and so on).
        const passed = await send(method, url, data, {
          ...publishableKey,
          [STOREFRONT_PROXY_SECRET_HEADER]: process.env.STOREFRONT_PROXY_SECRET ?? "",
        })
        expect([url, passed.status]).not.toEqual([url, 403])
      }
    })
  },
})
