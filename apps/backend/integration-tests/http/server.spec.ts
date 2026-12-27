import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, generateJwtToken, Modules } from "@medusajs/framework/utils"
import { createCartCreditLinesWorkflow } from "@medusajs/medusa/core-flows"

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

    // The loyalty plugin's own route refuses a customer without a balance, which this customer is.
    it("takes store credit off a cart for its own customer only, and leaves other credit on it", async () => {
      const container = getContainer()
      const key = await container
        .resolve(Modules.API_KEY)
        .createApiKeys({ title: "Test", type: "publishable", created_by: "test" })
      const [owner, stranger] = await container.resolve(Modules.CUSTOMER).createCustomers([
        { email: "owner@example.test", has_account: true },
        { email: "stranger@example.test", has_account: true },
      ])
      const cart = await container.resolve(Modules.CART).createCarts({ currency_code: "eur", customer_id: owner.id, email: owner.email })
      await createCartCreditLinesWorkflow(container).run({
        input: [
          { cart_id: cart.id, amount: 5, reference: "store-credit", reference_id: "sca_1", metadata: null },
          { cart_id: cart.id, amount: 3, reference: "goodwill", reference_id: "manual_1", metadata: null },
        ],
      })

      const removeAs = (customerId?: string) =>
        send("DELETE", `/store/carts/${cart.id}/store-credits`, undefined, {
          "x-publishable-api-key": key.token,
          ...(customerId
            ? {
                Authorization: `Bearer ${generateJwtToken(
                  { actor_id: customerId, actor_type: "customer", auth_identity_id: "authid_1", app_metadata: {} },
                  { secret: process.env.JWT_SECRET ?? "", expiresIn: "1h" }
                )}`,
              }
            : {}),
        })
      const references = async () => {
        const { data } = await container
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({ entity: "cart", fields: ["credit_lines.reference"], filters: { id: cart.id } })
        return (data[0]?.credit_lines ?? []).map((line: { reference?: string | null } | null) => line?.reference).sort()
      }

      expect((await removeAs()).status).toBe(401)
      expect((await removeAs(stranger.id)).status).toBe(400)
      expect(await references()).toEqual(["goodwill", "store-credit"])

      const removed = await removeAs(owner.id)
      expect([removed.status, removed.data]).toEqual([200, { id: cart.id }])
      expect(await references()).toEqual(["goodwill"])
    })
  },
})
