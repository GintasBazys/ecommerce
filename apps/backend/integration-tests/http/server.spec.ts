import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, generateJwtToken, Modules } from "@medusajs/framework/utils"
import { createCartCreditLinesWorkflow } from "@medusajs/medusa/core-flows"
import { createStoreCreditAccountsWorkflow, creditAccountsWorkflow, debitAccountsWorkflow } from "@medusajs/loyalty-plugin/workflows"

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

    it("puts a customer's store credit on their own cart, sets it again for a new total and takes it off", async () => {
      const container = getContainer()
      const key = await container
        .resolve(Modules.API_KEY)
        .createApiKeys({ title: "Test", type: "publishable", created_by: "test" })
      const [owner, stranger] = await container.resolve(Modules.CUSTOMER).createCustomers([
        { email: "owner@example.test", has_account: true },
        { email: "stranger@example.test", has_account: true },
      ])
      const cartModule = container.resolve(Modules.CART)
      const cart = await cartModule.createCarts({
        currency_code: "eur",
        customer_id: owner.id,
        email: owner.email,
        items: [{ title: "Shirt", quantity: 1, unit_price: 30 }],
      })
      await createCartCreditLinesWorkflow(container).run({
        input: [{ cart_id: cart.id, amount: 3, reference: "goodwill", reference_id: "manual_1", metadata: null }],
      })

      const setCredit = (use: unknown, customerId?: string) =>
        send("POST", `/store/carts/${cart.id}/use-store-credit`, { use }, {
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
      const credit = async () => {
        const { data } = await container
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({ entity: "cart", fields: ["credit_lines.reference", "credit_lines.amount"], filters: { id: cart.id } })
        return Object.fromEntries(
          (data[0]?.credit_lines ?? []).flatMap((line: { reference?: string | null; amount: unknown } | null) =>
            line ? [[line.reference, Number(line.amount)]] : []
          )
        )
      }

      expect((await setCredit(true)).status).toBe(401)
      expect((await setCredit(true, stranger.id)).status).toBe(400)
      expect((await setCredit("yes", owner.id)).status).toBe(400)
      expect(await credit()).toEqual({ goodwill: 3 })

      const { result: accounts } = await createStoreCreditAccountsWorkflow(container).run({
        input: [{ customer_id: owner.id, currency_code: "eur" }],
      })
      const accountId = accounts[0]?.id ?? ""
      await creditAccountsWorkflow(container).run({ input: [{ account_id: accountId, amount: 40, reference: "test", reference_id: "test_1" }] })

      const used = await setCredit(true, owner.id)
      expect([used.status, used.data]).toEqual([200, { id: cart.id }])
      expect(await credit()).toEqual({ goodwill: 3, "store-credit": 27 })

      // Worked out from the total without the old credit, up to the balance.
      await cartModule.addLineItems(cart.id, [{ title: "Hat", quantity: 1, unit_price: 20 }])
      expect((await setCredit(true, owner.id)).status).toBe(200)
      expect(await credit()).toEqual({ goodwill: 3, "store-credit": 40 })

      // With the balance spent, new credit is refused and the old one stays; taking it off still works.
      await debitAccountsWorkflow(container).run({ input: [{ account_id: accountId, amount: 40, reference: "test", reference_id: "test_2" }] })
      expect((await setCredit(true, owner.id)).status).toBe(400)
      expect(await credit()).toEqual({ goodwill: 3, "store-credit": 40 })
      expect((await setCredit(false, owner.id)).status).toBe(200)
      expect(await credit()).toEqual({ goodwill: 3 })

      await cartModule.updateCarts(cart.id, { completed_at: new Date() })
      expect((await setCredit(false, owner.id)).status).toBe(400)
    })
  },
})
