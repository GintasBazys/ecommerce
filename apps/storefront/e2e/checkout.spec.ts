import { addToCart, expect, findPhysicalProduct, gotoPage, test } from "./fixtures"

import type { Page, Response } from "@playwright/test"

// Stripe's test payment method for a Visa card that succeeds: https://docs.stripe.com/testing
const TEST_PAYMENT_METHOD = "pm_card_visa"
const STRIPE_API = "https://api.stripe.com/v1"
// Preparing the payment has the backend create a PaymentIntent at Stripe, which can take a while on a busy machine.
const PAYMENT_INTENT_TIMEOUT_MS = 60_000
// Coming back from the bank asks Stripe for the payment, places the order and opens it.
const ORDER_TIMEOUT_MS = 60_000

const isPaymentIntentResponse = (response: Response) => new URL(response.url()).pathname === "/api/orders/create-payment-intent" && response.ok()
const ADDRESS = {
    firstName: "E2E",
    lastName: "Shopper",
    address: "Gedimino pr. 1",
    postalCode: "01103",
    city: "Vilnius",
    province: "Vilnius",
    country: { label: "Lithuania", code: "LT" },
    phone: "+37060000000"
}

const step = (page: Page, name: string) => page.getByRole("region", { name: new RegExp(`^Step \\d: ${name}`) })

async function startGuestCheckout(page: Page, email: string) {
    await gotoPage(page, "/checkout")
    const contact = step(page, "Contact")
    await contact.getByRole("textbox", { name: "Email" }).fill(email)
    await contact.getByRole("button", { name: "Continue" }).click()
    await expect(page.getByRole("region", { name: "Step 1: Contact (completed)" })).toContainText(email)
}

async function fillAddress(page: Page, overrides: Partial<typeof ADDRESS> = {}) {
    const values = { ...ADDRESS, ...overrides }
    const address = step(page, "Delivery address")
    // The country first: choosing it can update the cart's region.
    await address.getByLabel("Country").selectOption({ label: values.country.label })
    await address.getByLabel("First name").fill(values.firstName)
    await address.getByLabel("Last name").fill(values.lastName)
    await address.getByLabel("Address line 1").fill(values.address)
    await address.getByLabel("Postal code").fill(values.postalCode)
    await address.getByLabel("City").fill(values.city)
    await address.getByLabel("Province / State").fill(values.province)
    await address.getByLabel("Phone").fill(values.phone)
    await expect(address.getByLabel("Country")).toHaveValue(values.country.code.toLowerCase())
    await address.getByRole("button", { name: "Continue to payment" }).click()
}

test.describe("checkout", () => {
    test.beforeEach(async ({ page }) => {
        await addToCart(page, await findPhysicalProduct(page))
    })

    test("guest checkout asks for a valid email before the address step", async ({ page }) => {
        await gotoPage(page, "/checkout")
        const contact = step(page, "Contact")

        await contact.getByRole("button", { name: "Continue" }).click()
        await expect(contact.getByRole("textbox", { name: "Email" })).toHaveAttribute("aria-invalid", "true")
        await expect(step(page, "Delivery address").getByRole("textbox")).toHaveCount(0)

        await contact.getByRole("textbox", { name: "Email" }).fill("not-an-email")
        await contact.getByRole("button", { name: "Continue" }).click()
        await expect(contact.getByRole("textbox", { name: "Email" })).toHaveAttribute("aria-invalid", "true")
    })

    test("the address step requires the delivery fields", async ({ page }) => {
        await startGuestCheckout(page, "e2e-guest@example.test")
        const address = step(page, "Delivery address")

        await address.getByRole("button", { name: "Continue to payment" }).click()

        for (const field of ["First name", "Last name", "Address line 1", "Postal code", "City", "Country"]) {
            await expect(address.getByLabel(field, { exact: true })).toHaveAttribute("aria-invalid", "true")
        }
        await expect(address.getByLabel("First name")).toBeFocused()
        await expect(step(page, "Shipping and payment").getByRole("radio")).toHaveCount(0)
    })

    // The storefront keeps the shopper's country in a cookie, which must not replace the one in an entered address.
    test("an address in another country, without a province, is still there after a reload", async ({ page }) => {
        await startGuestCheckout(page, "e2e-guest@example.test")
        await fillAddress(page, { postalCode: "10117", city: "Berlin", province: "", country: { label: "Germany", code: "DE" } })

        const completed = page.getByRole("region", { name: "Step 2: Delivery address (completed)" })
        await expect(completed).toContainText("Berlin, DE")

        await gotoPage(page, "/checkout")
        await expect(completed).toContainText("Berlin, DE")
    })

    test("a guest reaches a ready payment form after the address and shipping method", async ({ page }) => {
        // In CI the backend's Stripe key is this same secret, which forks and new repositories do not have.
        test.skip(Boolean(process.env.CI) && !process.env.E2E_STRIPE_SECRET_KEY, "The backend has no Stripe test key.")

        await startGuestCheckout(page, "e2e-guest@example.test")
        await fillAddress(page)
        await expect(page.getByRole("region", { name: "Step 2: Delivery address (completed)" })).toContainText(`${ADDRESS.city}, ${ADDRESS.country.code}`)

        const payment = step(page, "Shipping and payment")
        const payNow = payment.getByRole("button", { name: "Pay now" })
        await expect(payNow).toBeDisabled()
        await expect(payment.getByRole("status")).toHaveText("Select a shipping method to continue.")

        const paymentIntent = page.waitForResponse(isPaymentIntentResponse, { timeout: PAYMENT_INTENT_TIMEOUT_MS })
        await payment.getByRole("radio").first().check()
        await readClientSecret(await paymentIntent)

        await expect(page.locator("#payment-element iframe").first().contentFrame().getByRole("button", { name: "Card" })).toBeVisible()
        await expect(payNow).toBeEnabled()

        // Going back to the address closes the payment step; the form has to be there again on return. By keyboard: the
        // button can be under the sticky header, and a click right as the page scrolls it out gets lost among Stripe's iframes.
        await page.getByRole("region", { name: "Step 2: Delivery address (completed)" }).getByRole("button", { name: /edit/i }).press("Enter")
        await expect(page.locator("#payment-element")).toHaveCount(0)
        await step(page, "Delivery address").getByRole("button", { name: "Continue to payment" }).click()
        await expect(page.locator("#payment-element iframe").first().contentFrame().getByRole("button", { name: "Card" })).toBeVisible()
        await expect(payNow).toBeEnabled()
        // The order summary now includes shipping.
        await expect(page.getByRole("complementary").getByRole("region", { name: "Order summary" })).not.toContainText("Calculated at the next step")
    })

    // Places a real order. Stripe's payment form runs its own bot check (an invisible hCaptcha) that can hold a
    // headless browser at "Pay now", so the test does not confirm the payment in that form: it confirms the
    // storefront's PaymentIntent through Stripe's test API, as Stripe.js would, then completes the cart through the
    // storefront's own endpoint with the browser's session, and opens the confirmation page.
    test("a guest can place an order", async ({ page }) => {
        const { stripeKey, clientSecret, cartId } = await prepareTestPayment(page)
        const paid = await confirmTestPayment(stripeKey, clientSecret, { payment_method: TEST_PAYMENT_METHOD, return_url: "http://127.0.0.1/e2e" })
        expect(["succeeded", "requires_capture"]).toContain(paid.status)

        // page.request shares the browser's cookies, so the storefront sees the shopper's own cart session.
        const completion = await page.request.post("/api/cart/complete-cart", { data: { cartId } })
        expect(completion.status(), await completion.text()).toBe(200)
        const { type, order } = (await completion.json()) as { type?: string; order?: { id?: string } }
        expect(type).toBe("order")
        expect(order?.id).toBeTruthy()

        await gotoPage(page, `/order-completed?orderId=${encodeURIComponent(order?.id ?? "")}`)
        await expect(page.getByRole("heading", { level: 1, name: /^Order #\d+ confirmed$/ })).toBeVisible()

        // Completing the cart ends it, so the shopper starts over with an empty one.
        await gotoPage(page, "/cart")
        await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible()
    })

    // A lost response, or a closed browser: the money is taken but there is no order yet.
    test("a cart that is already paid cannot be changed, and checkout finishes its order", async ({ page }) => {
        test.slow()
        const { stripeKey, clientSecret, cartId } = await prepareTestPayment(page)
        await confirmTestPayment(stripeKey, clientSecret, { payment_method: TEST_PAYMENT_METHOD, return_url: "http://127.0.0.1/e2e" })

        const variantId = await readFirstVariantId(page)
        const change = await page.request.post("/api/cart/line-items", { data: { cartId, variant_id: variantId, quantity: 1 } })
        expect(change.status(), await change.text()).toBe(400)
        expect((await page.context().cookies()).find((cookie) => cookie.name === "cart_id")?.value).toBe(cartId)

        await gotoPage(page, "/checkout")
        await expect(page.getByRole("heading", { level: 1, name: /^Order #\d+ confirmed$/ })).toBeVisible({ timeout: ORDER_TIMEOUT_MS })
    })

    // EPS opens the shopper's bank. Stripe's test mode has a page of its own for the bank, with a button for each outcome.
    test("a guest who pays at their bank comes back to a placed order", async ({ page }) => {
        test.slow()
        await openTestBank(page, await prepareTestPayment(page))
        await chooseAtTestBank(page, /authorize test payment/i)

        await expect(page.getByRole("heading", { level: 1, name: /^Order #\d+ confirmed$/ })).toBeVisible({ timeout: ORDER_TIMEOUT_MS })
    })

    test("a guest still gets their order when Stripe's webhook placed it before they were back", async ({ page }) => {
        test.slow()
        const payment = await prepareTestPayment(page)
        const { medusaUrl, publishableKey } = await readPublicConfig(page)
        // Medusa completes the cart as it does for the webhook, before the page the shopper comes back to is requested.
        await page.route("**/payment-return?*", async (route) => {
            const completion = await fetch(`${medusaUrl}/store/carts/${payment.cartId}/complete`, {
                method: "POST",
                headers: { "x-publishable-api-key": publishableKey }
            })
            expect(((await completion.json()) as { type?: string }).type).toBe("order")
            await route.continue()
        })

        await openTestBank(page, payment)
        await chooseAtTestBank(page, /authorize test payment/i)

        await expect(page.getByRole("heading", { level: 1, name: /^Order #\d+ confirmed$/ })).toBeVisible({ timeout: ORDER_TIMEOUT_MS })
    })

    test("a guest whose bank payment fails can go back to checkout with their cart", async ({ page }) => {
        test.slow()
        await openTestBank(page, await prepareTestPayment(page))
        await chooseAtTestBank(page, /fail test payment/i)

        await expect(page.getByRole("heading", { level: 1, name: "Payment not completed" })).toBeVisible()
        await page.getByRole("link", { name: "Back to checkout" }).click()

        await expect(page.locator("#payment-element iframe").first().contentFrame().getByRole("button", { name: "Card" })).toBeVisible()
        await expect(step(page, "Shipping and payment").getByRole("button", { name: "Pay now" })).toBeEnabled()
    })
})

type TestPayment = { stripeKey: string; clientSecret: string; cartId: string }

// Takes a guest's cart to a ready payment form.
async function prepareTestPayment(page: Page): Promise<TestPayment> {
    const stripeKey = process.env.E2E_STRIPE_SECRET_KEY
    test.skip(!stripeKey, "E2E_STRIPE_SECRET_KEY (the backend's sk_test_ key) is not set in apps/storefront/.env.")

    // Never confirm a payment on a live Stripe account.
    if (!stripeKey?.startsWith("sk_test_") && !stripeKey?.startsWith("rk_test_")) {
        throw new Error("E2E_STRIPE_SECRET_KEY must be a Stripe test-mode key (sk_test_ or rk_test_).")
    }

    await startGuestCheckout(page, `e2e-${Date.now()}@example.test`)
    await fillAddress(page)

    const payment = step(page, "Shipping and payment")
    const paymentIntent = page.waitForResponse(isPaymentIntentResponse, { timeout: PAYMENT_INTENT_TIMEOUT_MS })
    await payment.getByRole("radio").first().check()
    const clientSecret = await readClientSecret(await paymentIntent)
    await expect(payment.getByRole("button", { name: "Pay now" })).toBeEnabled()

    const cartId = (await page.context().cookies()).find((cookie) => cookie.name === "cart_id")?.value ?? ""
    expect(cartId).toBeTruthy()

    return { stripeKey, clientSecret, cartId }
}

// Chooses EPS for the payment and opens Stripe's test page for the bank, with the return address checkout uses.
async function openTestBank(page: Page, { stripeKey, clientSecret, cartId }: TestPayment) {
    const confirmed = await confirmTestPayment(stripeKey, clientSecret, {
        "payment_method_data[type]": "eps",
        "payment_method_data[billing_details][name]": `${ADDRESS.firstName} ${ADDRESS.lastName}`,
        return_url: new URL(`/payment-return?cart=${cartId}`, page.url()).href
    })
    const bankUrl = confirmed.next_action?.redirect_to_url?.url
    expect(bankUrl).toBeTruthy()
    await page.goto(bankUrl ?? "")
}

async function readClientSecret(response: Response) {
    const { clientSecret: secret } = (await response.json()) as { clientSecret?: string }

    if (!secret?.includes("_secret_")) {
        throw new Error("The storefront returned no Stripe client secret for the cart.")
    }

    return secret
}

async function readFirstVariantId(page: Page): Promise<string> {
    const regionId = (await page.context().cookies()).find((cookie) => cookie.name === "region_id")?.value ?? ""
    const response = await page.request.get("/api/cart/cart", { params: { region_id: regionId } })
    const { cart } = (await response.json()) as { cart?: { items?: { variant_id?: string }[] } }
    const variantId = cart?.items?.[0]?.variant_id ?? ""
    expect(variantId).toBeTruthy()
    return variantId
}

async function chooseAtTestBank(page: Page, name: RegExp) {
    await page.getByRole("link", { name }).or(page.getByRole("button", { name })).click()
}

// The storefront's public settings, which Nuxt writes into every page.
async function readPublicConfig(page: Page) {
    const html = await (await page.request.get("/")).text()
    const read = (key: string): string => {
        const value = new RegExp(`${key}:("[^"]*")`).exec(html)?.[1]
        expect(value, key).toBeTruthy()
        return JSON.parse(value ?? "") as string
    }

    return { medusaUrl: read("medusaUrl"), publishableKey: read("publishableKey") }
}

type ConfirmedPayment = { status?: string; next_action?: { redirect_to_url?: { url?: string } }; error?: { message?: string } }

// Confirms the PaymentIntent through Stripe's test API, the step Stripe.js does when the shopper clicks "Pay now".
// Plain fetch, not Playwright's request: a failed test's trace records those with their headers, the key included,
// and CI uploads it.
async function confirmTestPayment(stripeKey: string, clientSecret: string, params: Record<string, string>): Promise<ConfirmedPayment> {
    const paymentIntentId = clientSecret.slice(0, clientSecret.indexOf("_secret_"))
    const response = await fetch(`${STRIPE_API}/payment_intents/${paymentIntentId}/confirm`, {
        method: "POST",
        headers: { Authorization: `Bearer ${stripeKey}` },
        body: new URLSearchParams(params)
    })
    const body = (await response.json()) as ConfirmedPayment

    expect(response.ok, body.error?.message).toBe(true)
    return body
}
