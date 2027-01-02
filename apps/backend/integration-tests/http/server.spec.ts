import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, generateJwtToken, Modules } from "@medusajs/framework/utils"
import {
  completeCartWorkflow,
  createCartCreditLinesWorkflow,
  createOrderCreditLinesWorkflow,
  createPriceListsWorkflow,
  createProductsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  addGiftCardToCartWorkflow,
  createGiftCardsWorkflow,
  createStoreCreditAccountsWorkflow,
  creditAccountsWorkflow,
  debitAccountsWorkflow,
} from "@medusajs/loyalty-plugin/workflows"

import { orderGiftCardAccounts } from "../../src/lib/canceled-order-gift-cards"
import { STOREFRONT_PROXY_SECRET_HEADER } from "../../src/lib/storefront-proxy"
import { INVOICE_MODULE } from "../../src/modules/invoice-generator"
import type InvoiceGeneratorService from "../../src/modules/invoice-generator/service"
import deleteFacebookAccessTokens from "../../src/migration-scripts/delete-facebook-access-tokens"
import { WISHLIST_MODULE } from "../../src/modules/wishlist"
import type WishlistModuleService from "../../src/modules/wishlist/service"
import seedCatalog from "../../src/scripts/seed-catalog"
import { generateInvoicePdfWorkflow } from "../../src/workflows/generate-invoice-pdf"
import { retryFailedEmailsWorkflow } from "../../src/workflows/retry-failed-emails"
import { setLocalizedHandlesWorkflow } from "../../src/workflows/set-localized-handles"
import { LOCALIZED_HANDLE_MODULE } from "../../src/modules/localized-handle"
import type LocalizedHandleModuleService from "../../src/modules/localized-handle/service"

// Includes running every migration, which takes 10 seconds on an idle laptop and over a minute on a busy machine.
jest.setTimeout(3 * 60 * 1000)

// Starts the whole server on a new, migrated database. Keep every HTTP test in this file: Medusa's modules fail to
// load when a second file starts another server in the same Jest process, and starting it is most of the run time.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    const send = (method: string, url: string, data: object | undefined, headers: Record<string, string>) =>
      api.request({ method, url, data, headers, validateStatus: () => true })

    // Resend's answers. Every email is accepted unless a test says otherwise, and none leaves this machine.
    const answer = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
    let fetchSpy: jest.SpiedFunction<typeof fetch>
    beforeEach(() => {
      fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(async () => answer(200, { id: "email_1" }))
    })
    afterEach(() => fetchSpy.mockRestore())

    // Signs in as the customer, for `send`.
    const customerHeaders = (customerId: string) => ({
      Authorization: `Bearer ${generateJwtToken(
        { actor_id: customerId, actor_type: "customer", auth_identity_id: "authid_1", app_metadata: {} },
        { secret: process.env.JWT_SECRET ?? "", expiresIn: "1h" }
      )}`,
    })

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

    // The only test that may log in as an admin: the limit counts every attempt this server process has seen.
    it("stops answering an address that keeps trying to log in to the admin", async () => {
      const logIn = (url: string) => send("POST", url, { email: "admin@example.test", password: "guess" }, {})

      for (let attempt = 1; attempt <= 20; attempt++) {
        expect([attempt, (await logIn("/auth/user/emailpass")).status]).toEqual([attempt, 401])
      }

      for (const url of ["/auth/user/emailpass", "/auth/user/%65mailpass", "/auth/user/emailpass/register"]) {
        const refused = await logIn(url)
        expect([url, refused.status, Number(refused.headers["retry-after"]) > 0]).toEqual([url, 429, true])
      }
    })

    it("deletes the access tokens saved with Facebook logins, and nothing else", async () => {
      const authModule = getContainer().resolve(Modules.AUTH)
      const { id } = await authModule.createAuthIdentities({
        provider_identities: [
          { provider: "facebook", entity_id: "fb_1", provider_metadata: { access_token: "secret", kept: "yes" } },
          { provider: "google", entity_id: "g_1", provider_metadata: { access_token: "other" } },
        ],
      })

      await deleteFacebookAccessTokens({ container: getContainer(), args: [] })

      const identity = await authModule.retrieveAuthIdentity(id, { relations: ["provider_identities"] })
      const metadata = identity.provider_identities?.map(({ provider, provider_metadata }) => [provider, provider_metadata])
      expect(Object.fromEntries(metadata ?? [])).toEqual({ facebook: { kept: "yes" }, google: { access_token: "other" } })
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
          ...(customerId ? customerHeaders(customerId) : {}),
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

    // A region and a publishable key that sells the given products (handle to price in EUR), newest last.
    const openShop = async (prices: Record<string, number>) => {
      const container = getContainer()
      const region = await container.resolve(Modules.REGION).createRegions({ name: "Europe", currency_code: "eur", automatic_taxes: false })
      const channel = await container.resolve(Modules.SALES_CHANNEL).createSalesChannels({ name: "Shop" })
      const key = await container.resolve(Modules.API_KEY).createApiKeys({ title: "Shop", type: "publishable", created_by: "test" })
      await container.resolve(ContainerRegistrationKeys.LINK).create({
        [Modules.API_KEY]: { publishable_key_id: key.id },
        [Modules.SALES_CHANNEL]: { sales_channel_id: channel.id },
      })

      const products: Record<string, { id: string; variant_id: string }> = {}
      for (const [handle, amount] of Object.entries(prices)) {
        const { result } = await createProductsWorkflow(container).run({
          input: {
            products: [
              {
                title: handle,
                handle,
                status: "published",
                options: [{ title: "Size", values: ["One"] }],
                sales_channels: [{ id: channel.id }],
                variants: [{ title: "One", options: { Size: "One" }, manage_inventory: false, prices: [{ currency_code: "eur", amount }] }],
              },
            ],
          },
        })
        products[handle] = { id: result[0].id, variant_id: result[0].variants[0].id }
      }

      const get = async (path: string, headers: Record<string, string> = {}) =>
        (await send("GET", path, undefined, { "x-publishable-api-key": key.token, ...headers })).data
      const list = (path: string, headers?: Record<string, string>) => get(`${path}${path.includes("?") ? "&" : "?"}region_id=${region.id}`, headers)
      return { products, get, list }
    }

    const handlesOf = ({ products }: { products: { handle: string }[] }) => products.map(({ handle }) => handle)

    it("ranks bestsellers by what each order holds now, without what came back", async () => {
      const container = getContainer()
      const { products, list } = await openShop({ edited: 10, popular: 10, returned: 10 })
      const orderModule = container.resolve(Modules.ORDER)
      const order = (handle: string, quantity: number) =>
        orderModule.createOrders({
          currency_code: "eur",
          items: [{ title: handle, quantity, unit_price: 10, product_id: products[handle].id }],
        })

      await order("popular", 8)
      const edited = await order("edited", 3)
      const extra = { title: "Extra", quantity: 1, unit_price: 1 }
      for (let edit = 1; edit <= 3; edit++) {
        const [item] = await orderModule.createOrderLineItems([extra] as never)
        const change = await orderModule.createOrderChange({
          order_id: edited.id,
          actions: [{ action: "ITEM_ADD", reference: "order_line_item", reference_id: item.id, details: { reference_id: item.id, quantity: 1, unit_price: 1 } }],
        } as never)
        await orderModule.confirmOrderChange({ id: change.id, confirmed_by: "test" })
      }
      const returned = await order("returned", 9)
      await container
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw("UPDATE order_item SET return_received_quantity = 9 WHERE order_id = ?", [returned.id])

      const ranked: { products: { handle: string; quantity_sold: number }[] } = await list("/store/products/bestselling")

      expect(ranked.products.map(({ handle, quantity_sold }) => [handle, quantity_sold])).toEqual([
        ["popular", 8],
        ["edited", 3],
      ])
    })

    it("lists products with the signed-in customer's group prices", async () => {
      const container = getContainer()
      const { products, list } = await openShop({ shirt: 20 })
      const customerModule = container.resolve(Modules.CUSTOMER)
      const [member, other] = await customerModule.createCustomers([
        { email: "member@example.test", has_account: true },
        { email: "other@example.test", has_account: true },
      ])
      const group = await customerModule.createCustomerGroups({ name: "Members" })
      await customerModule.addCustomerToGroup({ customer_id: member.id, customer_group_id: group.id })
      await createPriceListsWorkflow(container).run({
        input: {
          price_lists_data: [
            {
              title: "Members",
              description: "Members only",
              status: "active",
              rules: { "customer.groups.id": [group.id] },
              prices: [{ variant_id: products.shirt.variant_id, currency_code: "eur", amount: 15 }],
            },
          ],
        },
      })

      const priceOf = async (headers?: Record<string, string>) =>
        (await list("/store/category-products", headers)).products[0].variants[0].calculated_price.calculated_amount

      expect(await priceOf()).toBe(20)
      expect(await priceOf(customerHeaders(other.id))).toBe(20)
      expect(await priceOf(customerHeaders(member.id))).toBe(15)
      expect((await list("/store/products/on-sale")).count).toBe(0)
      expect(handlesOf(await list("/store/products/on-sale", customerHeaders(member.id)))).toEqual(["shirt"])
    })

    it("lists the newest products first, in the order asked for, and never more than a page", async () => {
      const { get, list } = await openShop({ b: 1, c: 1, a: 1 })

      expect(handlesOf(await list("/store/category-products"))).toEqual(["a", "c", "b"])
      expect(handlesOf(await list("/store/category-products?order=title"))).toEqual(["a", "b", "c"])
      expect(handlesOf(await list("/store/category-products?order=metadata"))).toEqual(["a", "c", "b"])
      expect((await list("/store/category-products?limit=1000000")).limit).toBe(48)
      expect((await get("/store/blog/posts?limit=1000000")).limit).toBe(100)
      expect((await get("/store/products/prod_1/reviews?limit=1000000")).limit).toBe(48)
    })

    it("keeps a URL handle to one product", async () => {
      const container = getContainer()
      const { products, get } = await openShop({ shirt: 20, mug: 5 })
      const service = container.resolve<LocalizedHandleModuleService>(LOCALIZED_HANDLE_MODULE)
      const setHandle = (entity_id: string, handle: string) =>
        setLocalizedHandlesWorkflow(container).run({ input: { entity_type: "product", entity_id, handles: { "lt-LT": handle } } })
      const find = async (handle: string) => (await get(`/store/localized-handles?entity_type=product&handle=${handle}`)).entity_id
      await setHandle(products.shirt.id, "marskiniai")
      expect(await find("marskiniai")).toBe(products.shirt.id)

      // Refused on create and on update, and nothing of it stays.
      const clash = { type: "duplicate_error", message: 'Another product already uses the handle "marskiniai" in lt-LT.' }
      const create = createProductsWorkflow(container).run({
        input: { products: [{ title: "Marskiniai", handle: "marskiniai", options: [{ title: "Size", values: ["One"] }] }] },
      })
      await expect(create).rejects.toMatchObject(clash)
      const update = (id: string) => updateProductsWorkflow(container).run({ input: { selector: { id }, update: { handle: "marskiniai" } } })
      await expect(update(products.mug.id)).rejects.toMatchObject(clash)
      const productModule = container.resolve(Modules.PRODUCT)
      expect(await productModule.listProducts({ handle: "marskiniai" })).toEqual([])
      expect((await productModule.retrieveProduct(products.mug.id)).handle).toBe("mug")
      await update(products.shirt.id)

      // A clash from before the check: the product whose own handle it is wins.
      await service.createLocalizedHandles({ entity_type: "product", entity_id: products.shirt.id, locale_code: "de-DE", handle: "mug" })
      expect(await find("mug")).toBe(products.mug.id)

      // Two saves at once: the one that is refused keeps the handle it had.
      await setHandle(products.mug.id, "puodelis")
      const [row] = await service.listLocalizedHandles({ entity_id: products.mug.id })
      await expect(
        service.replaceLocalizedHandles({
          deleteIds: [row.id],
          create: [{ entity_type: "product", entity_id: products.mug.id, locale_code: "lt-LT", handle: "marskiniai" }],
        })
      ).rejects.toThrow()
      expect(await find("puodelis")).toBe(products.mug.id)
    })

    it("seeds prices that include VAT, and leaves the setting alone once there are prices", async () => {
      const container = getContainer()
      const pricing = container.resolve(Modules.PRICING)
      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const seed = () => seedCatalog({ container, args: [] })
      const eurPreference = async () => (await pricing.listPricePreferences({ attribute: "currency_code", value: "eur" }))[0]

      await seed()
      expect((await eurPreference()).is_tax_inclusive).toBe(true)

      const key = await container.resolve(Modules.API_KEY).createApiKeys({ title: "Shop", type: "publishable", created_by: "test" })
      const { data: [store] } = await query.graph({ entity: "store", fields: ["default_sales_channel_id"] })
      await container.resolve(ContainerRegistrationKeys.LINK).create({
        [Modules.API_KEY]: { publishable_key_id: key.id },
        [Modules.SALES_CHANNEL]: { sales_channel_id: store.default_sales_channel_id },
      })
      const { data: [region] } = await query.graph({ entity: "region", fields: ["id"] })
      const path = `/store/products?limit=1&fields=*variants.calculated_price&country_code=lt&region_id=${region.id}`
      const { products } = (await send("GET", path, undefined, { "x-publishable-api-key": key.token })).data
      const price = products[0].variants[0].calculated_price
      expect(price.calculated_amount_with_tax).toBe(price.calculated_amount)
      expect(price.calculated_amount_without_tax).toBeCloseTo(price.calculated_amount / 1.21)

      // What the shop's admin chose since stays.
      await pricing.updatePricePreferences((await eurPreference()).id, { is_tax_inclusive: false })
      await seed()
      expect((await eurPreference()).is_tax_inclusive).toBe(false)
    })

    it("lists a customer's newest saved products, up to a limit", async () => {
      const container = getContainer()
      const key = await container.resolve(Modules.API_KEY).createApiKeys({ title: "Shop", type: "publishable", created_by: "test" })
      const customer = await container.resolve(Modules.CUSTOMER).createCustomers({ email: "saver@example.com" })
      const wishlists = container.resolve<WishlistModuleService>(WISHLIST_MODULE)
      await wishlists.createWishlistItems({ customer_id: customer.id, product_id: "prod_oldest" })
      await wishlists.createWishlistItems(Array.from({ length: 500 }, (_, index) => ({ customer_id: customer.id, product_id: `prod_${index}` })))

      const response = await send("GET", "/store/wishlists", undefined, { "x-publishable-api-key": key.token, ...customerHeaders(customer.id) })
      const saved: string[] = response.data.wishlist.items.map(({ product_id }: { product_id: string }) => product_id)
      expect(saved).toHaveLength(500)
      expect(saved).not.toContain("prod_oldest")
    })

    // Without an email address, so that nothing sends one, unless it is given.
    const placeOrder = (customer_id?: string, email?: string) =>
      getContainer()
        .resolve(Modules.ORDER)
        .createOrders({
          currency_code: "eur",
          customer_id,
          email,
          items: [{ title: "Gift card", quantity: 2, unit_price: 25, tax_lines: [{ code: "vat", rate: 21 }] }],
          shipping_methods: [{ name: "Courier", amount: 4.99, tax_lines: [{ code: "vat", rate: 21 }] }],
        })

    // Medusa leaves out fields it doesn't allow without an error.
    it("lists a customer's orders with the credit lines their refunds add", async () => {
      const container = getContainer()
      const key = await container.resolve(Modules.API_KEY).createApiKeys({ title: "Test", type: "publishable", created_by: "test" })
      const customer = await container.resolve(Modules.CUSTOMER).createCustomers({ email: "orders@example.test", has_account: true })
      const { id } = await placeOrder(customer.id)
      await createOrderCreditLinesWorkflow(container).run({
        input: { id, credit_lines: [{ order_id: id, amount: 10, reference: "refund", reference_id: "ref_1" }] } as never,
      })

      const { data } = await send("GET", "/store/orders?fields=*items,*credit_lines", undefined, {
        "x-publishable-api-key": key.token,
        ...customerHeaders(customer.id),
      })

      expect(data.orders).toEqual([expect.objectContaining({ id, credit_lines: [expect.objectContaining({ amount: 10, reference: "refund" })] })])
    })

    it("issues one invoice per order, which later changes to the order leave alone", async () => {
      const container = getContainer()
      const customer = await container.resolve(Modules.CUSTOMER).createCustomers({ email: "invoice@example.test" })
      const { id } = await placeOrder(customer.id)
      const invoice = async () => (await generateInvoicePdfWorkflow(container).run({ input: { order_id: id } })).result.pdf_buffer

      // The confirmation email and a download at the same moment.
      const [first, second] = await Promise.all([invoice(), invoice()])
      // What a refund does to the order's total.
      await createOrderCreditLinesWorkflow(container).run({
        input: { id, credit_lines: [{ order_id: id, amount: 10, reference: "refund", reference_id: "ref_1" }] } as never,
      })
      const later = await invoice()

      expect(Buffer.from(first).subarray(0, 5).toString()).toBe("%PDF-")
      expect(Buffer.from(second).equals(Buffer.from(first))).toBe(true)
      expect(Buffer.from(later).equals(Buffer.from(first))).toBe(true)

      const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "invoice",
        fields: ["display_id", "status", "pdf_content"],
        filters: { order_id: id } as never,
      })
      expect(data).toHaveLength(1)
      // (50 + 4.99) with 21% VAT.
      expect(JSON.stringify(data[0])).toContain("€66.54")
    })

    it("invoices an order that began as a draft for what it had when it was placed", async () => {
      const container = getContainer()
      const orderModule = container.resolve(Modules.ORDER)
      // As in the admin: the draft is made empty, and the items are added in an edit.
      const draft = { currency_code: "eur", status: "draft", is_draft_order: true }
      const { id } = await orderModule.createOrders(draft)
      const addItem = async (title: string, unit_price: number) => {
        const [item] = await orderModule.createOrderLineItems([{ title, quantity: 1, unit_price }] as never)
        const change = await orderModule.createOrderChange({
          order_id: id,
          actions: [{ action: "ITEM_ADD", reference: "order_line_item", reference_id: item.id, details: { reference_id: item.id, quantity: 1, unit_price } }],
        } as never)
        await orderModule.confirmOrderChange({ id: change.id, confirmed_by: "test" })
        return (await orderModule.retrieveOrder(id)).version
      }
      const order_version = await addItem("Lamp", 40)
      expect(order_version).toBeGreaterThan(1)
      await orderModule.updateOrders([{ id, status: "pending", is_draft_order: false }] as never)

      // The confirmation email fails to make the PDF, the order is edited, and the invoice is downloaded after that.
      await container.resolve<InvoiceGeneratorService>(INVOICE_MODULE).getOrderInvoice(id, order_version)
      await addItem("Shade", 15)
      await generateInvoicePdfWorkflow(container).run({ input: { order_id: id } })

      const [invoice] = await container.resolve<InvoiceGeneratorService>(INVOICE_MODULE).listInvoices({ order_id: id })
      const content = JSON.stringify(invoice.pdf_content)
      expect(content).toContain("Lamp")
      expect(content).toContain("€40.00")
      expect(content).not.toContain("Shade")
    })

    it("doesn't use up an invoice number for an order that doesn't exist", async () => {
      const container = getContainer()
      await expect(generateInvoicePdfWorkflow(container).run({ input: { order_id: "order_missing" } })).rejects.toMatchObject({ type: "not_found" })
      expect(await container.resolve<InvoiceGeneratorService>(INVOICE_MODULE).listInvoices({ order_id: "order_missing" })).toEqual([])
    })

    // Signs in as the admin, for `send`.
    const adminHeaders = async () => {
      const { token } = await getContainer().resolve(Modules.API_KEY).createApiKeys({ title: "Test", type: "secret", created_by: "test" })
      return { Authorization: `Basic ${Buffer.from(`${token}:`).toString("base64")}` }
    }

    it("empties unused gift cards when their order is cancelled, and refuses once one was used", async () => {
      const container = getContainer()
      const admin = await adminHeaders()
      const cancel = (id: string) => send("POST", `/admin/orders/${id}/cancel`, {}, admin)
      const orderWithCards = async (prefix: string) => {
        const { id } = await placeOrder()
        await createGiftCardsWorkflow(container).run({
          input: [1, 2].map((n) => ({
            code: `${prefix}-${n}`,
            value: 25,
            currency_code: "eur",
            expires_at: null,
            reference: "order",
            reference_id: id,
            line_item_id: "item_1",
            metadata: null,
          })) as never,
        })
        return id
      }
      const balances = async (id: string) => (await orderGiftCardAccounts(container, id)).map(({ balance }) => balance)
      const status = async (id: string) => (await container.resolve(Modules.ORDER).retrieveOrder(id)).status

      const unused = await orderWithCards("UNUSED")
      expect(await balances(unused)).toEqual([25, 25])
      expect((await cancel(unused)).status).toBe(200)
      expect(await status(unused)).toBe("canceled")
      expect(await balances(unused)).toEqual([0, 0])

      const used = await orderWithCards("USED")
      const [{ account_id }] = await orderGiftCardAccounts(container, used)
      await debitAccountsWorkflow(container).run({ input: [{ account_id, amount: 5, reference: "order", reference_id: "order_2" }] })
      const refused = await cancel(used)
      expect(refused.status).toBe(400)
      expect(refused.data.message).toContain("already been used")
      expect(await status(used)).toBe("pending")
      expect((await balances(used)).sort()).toEqual([20, 25])
    })

    it("gives gift card and store credit back once when an order paid with them is cancelled", async () => {
      const container = getContainer()
      const admin = await adminHeaders()
      const customer = await container.resolve(Modules.CUSTOMER).createCustomers({ email: "credit@example.test", has_account: true })
      const { result: accounts } = await createStoreCreditAccountsWorkflow(container).run({ input: [{ customer_id: customer.id, currency_code: "eur" }] })
      const accountId = accounts[0]?.id ?? ""
      await creditAccountsWorkflow(container).run({ input: [{ account_id: accountId, amount: 40, reference: "test", reference_id: "test_1" }] })
      const boughtOn = await placeOrder()
      await createGiftCardsWorkflow(container).run({
        input: [
          { code: "PAYS", value: 25, currency_code: "eur", expires_at: null, reference: "order", reference_id: boughtOn.id, line_item_id: "item_1", metadata: null },
        ] as never,
      })
      const cardAccount = async () => (await orderGiftCardAccounts(container, boughtOn.id))[0]
      const balances = async () => {
        const { data } = await container
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({ entity: "store_credit_account", fields: ["balance"], filters: { id: accountId } })
        return { card: (await cardAccount()).balance, account: (data[0] as unknown as { balance: number }).balance }
      }

      const cart = await container.resolve(Modules.CART).createCarts({
        currency_code: "eur",
        customer_id: customer.id,
        email: customer.email,
        items: [{ title: "Lesson", quantity: 1, unit_price: 50, requires_shipping: false }],
      })
      await addGiftCardToCartWorkflow(container).run({ input: { cart_id: cart.id, code: "PAYS" } })
      await createCartCreditLinesWorkflow(container).run({
        input: [{ cart_id: cart.id, amount: 25, reference: "store-credit", reference_id: accountId, metadata: null }],
      })
      const { result: order } = await completeCartWorkflow(container).run({ input: { id: cart.id } })
      expect(await balances()).toEqual({ card: 0, account: 15 })

      const cancel = (id: string) => send("POST", `/admin/orders/${id}/cancel`, {}, admin)
      // The card was used, so the order it was bought on can't be cancelled now, but it can once this one was.
      expect((await cancel(boughtOn.id)).status).toBe(400)
      // Twice at the same moment, as from two open tabs.
      const answers = await Promise.all([cancel(order.id), cancel(order.id)])
      expect(answers.map(({ status }) => status)).toContain(200)
      expect(await balances()).toEqual({ card: 25, account: 40 })
      expect((await cancel(order.id)).status).toBe(400)
      expect(await balances()).toEqual({ card: 25, account: 40 })

      // The email is sent in the background, after the cancel has answered.
      const findEmail = async () =>
        (await container.resolve(Modules.NOTIFICATION).listNotifications({ to: customer.email, template: "order-canceled" } as never))[0]
      const deadline = Date.now() + 10_000
      let email = await findEmail()
      while (!email && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 100))
        email = await findEmail()
      }
      expect(email?.data).toMatchObject({ refunded_total: 0, refund_due: 0, returned_credit: 50 })

      expect((await cancel(boughtOn.id)).status).toBe(200)
      expect(await balances()).toEqual({ card: 0, account: 40 })
    })

    it("stores a return label as a private file, after which the customer can't cancel the return", async () => {
      const container = getContainer()
      const orderModule = container.resolve(Modules.ORDER)
      const key = await container.resolve(Modules.API_KEY).createApiKeys({ title: "Test", type: "publishable", created_by: "test" })
      const { id } = await placeOrder(undefined, "label@example.test")
      const orderReturn = await orderModule.createReturns({ order_id: id, status: "requested" } as never)
      const admin = await adminHeaders()
      const sendLabel = (content: Buffer, returnId = orderReturn.id) => send("POST", `/admin/return-requests/${returnId}/label`, { content: content.toString("base64") }, admin)

      expect((await sendLabel(Buffer.from("<html>"))).status).toBe(400)
      // Larger than the 100 KB Medusa accepts by default.
      const sent = await sendLabel(Buffer.concat([Buffer.from("%PDF-1.7"), Buffer.alloc(4 * 1024 * 1024)]))
      expect([sent.status, sent.data]).toEqual([200, { return_id: orderReturn.id, emailed: true }])

      const takeLabel = async (returnId: string) => {
        const { metadata } = await orderModule.retrieveReturn(returnId)
        const fileName = String(metadata?.label_url).split("/").pop() ?? ""
        await container.resolve(Modules.FILE).deleteFiles([fileName])
        return fileName
      }
      expect(await takeLabel(orderReturn.id)).toMatch(/^private-.*return-label.*\.pdf$/)

      // Staff are told when there was no address to send it to.
      const withoutEmail = await orderModule.createReturns({ order_id: (await placeOrder()).id, status: "requested" } as never)
      expect((await sendLabel(Buffer.from("%PDF-1.7"), withoutEmail.id)).data).toEqual({ return_id: withoutEmail.id, emailed: false })
      await takeLabel(withoutEmail.id)

      const canceled = await send("POST", `/store/orders/${id}/returns/${orderReturn.id}/cancel`, {}, {
        "x-publishable-api-key": key.token,
        [STOREFRONT_PROXY_SECRET_HEADER]: process.env.STOREFRONT_PROXY_SECRET ?? "",
      })
      expect([canceled.status, canceled.data.message]).toEqual([400, expect.stringContaining("label was already sent")])
      expect((await orderModule.retrieveReturn(orderReturn.id)).status).toBe("requested")
    })

    it("records an email Resend refused as failed, and sends it again later with the same key", async () => {
      const container = getContainer()
      const read = async () => {
        const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
          entity: "notification",
          fields: ["id", "status", "external_id"],
          filters: { idempotency_key: "customer-welcome/cus_1" } as never,
        })
        return data
      }
      const now = Date.now()

      fetchSpy.mockResolvedValueOnce(answer(422, { statusCode: 422, name: "validation_error", message: "Refused" }))
      await expect(
        container.resolve(Modules.NOTIFICATION).createNotifications([
          {
            to: "shopper@example.test",
            channel: "email",
            template: "customer-welcome",
            data: { first_name: "Ada", locale: "en" },
            idempotency_key: "customer-welcome/cus_1",
          },
        ])
      ).rejects.toThrow("validation_error")
      const [failed] = await read()
      expect(failed.status).toBe("failure")

      fetchSpy.mockResolvedValueOnce(answer(200, { id: "email_1" }))
      const clock = jest.spyOn(Date, "now").mockReturnValue(now + 6 * 60 * 1000)
      const { result } = await retryFailedEmailsWorkflow(container).run({ input: {} })
      clock.mockRestore()

      expect(result).toEqual({ retried: 1, failed: 0 })
      expect(await read()).toEqual([{ id: failed.id, status: "success", external_id: "email_1" }])
      const keys = fetchSpy.mock.calls.map(([, init]) => new Headers(init?.headers).get("idempotency-key"))
      expect(keys).toEqual(["customer-welcome/cus_1", "customer-welcome/cus_1"])
    })
  },
})
