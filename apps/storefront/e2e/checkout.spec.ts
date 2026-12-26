import { addToCart, expect, findPhysicalProduct, gotoPage, test } from "./fixtures"

import type { Page, Response } from "@playwright/test"

// Stripe's test payment method for a Visa card that succeeds: https://docs.stripe.com/testing
const TEST_PAYMENT_METHOD = "pm_card_visa"
const STRIPE_API = "https://api.stripe.com/v1"
// Preparing the payment has the backend create a PaymentIntent at Stripe, which can take a while on a busy machine.
const PAYMENT_INTENT_TIMEOUT_MS = 60_000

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

async function fillAddress(page: Page) {
    const address = step(page, "Delivery address")
    // The country first: choosing it can update the cart's region.
    await address.getByLabel("Country").selectOption({ label: ADDRESS.country.label })
    await address.getByLabel("First name").fill(ADDRESS.firstName)
    await address.getByLabel("Last name").fill(ADDRESS.lastName)
    await address.getByLabel("Address line 1").fill(ADDRESS.address)
    await address.getByLabel("Postal code").fill(ADDRESS.postalCode)
    await address.getByLabel("City").fill(ADDRESS.city)
    await address.getByLabel("Province / State").fill(ADDRESS.province)
    await address.getByLabel("Phone").fill(ADDRESS.phone)
    await expect(address.getByLabel("Country")).toHaveValue(ADDRESS.country.code.toLowerCase())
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
        await expect(step(page, "Shipping and payment").getByRole("radio")).toHaveCount(0)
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
        // The order summary now includes shipping.
        await expect(page.getByRole("complementary").getByRole("region", { name: "Order summary" })).not.toContainText("Calculated at the next step")
    })

    // Places a real order. Stripe's payment form runs its own bot check (an invisible hCaptcha) that can hold a
    // headless browser at "Pay now", so the test does not confirm the payment in that form: it confirms the
    // storefront's PaymentIntent through Stripe's test API, as Stripe.js would, then completes the cart through the
    // storefront's own endpoint with the browser's session, and opens the confirmation page.
    test("a guest can place an order", async ({ page }) => {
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

        await confirmTestPayment(stripeKey, clientSecret)

        // page.request shares the browser's cookies, so the storefront sees the shopper's own cart session.
        const cartId = (await page.context().cookies()).find((cookie) => cookie.name === "cart_id")?.value
        expect(cartId).toBeTruthy()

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
})

async function readClientSecret(response: Response) {
    const payload = (await response.json()) as { clientSecret?: string; client_secret?: string }
    const secret = payload.clientSecret ?? payload.client_secret

    if (!secret?.includes("_secret_")) {
        throw new Error("The storefront returned no Stripe client secret for the cart.")
    }

    return secret
}

// Confirms the PaymentIntent with Stripe's test Visa, the step Stripe.js does when the shopper clicks "Pay now".
// Plain fetch, not Playwright's request: a failed test's trace records those with their headers, the key included,
// and CI uploads it.
async function confirmTestPayment(stripeKey: string, clientSecret: string) {
    const paymentIntentId = clientSecret.slice(0, clientSecret.indexOf("_secret_"))
    const response = await fetch(`${STRIPE_API}/payment_intents/${paymentIntentId}/confirm`, {
        method: "POST",
        headers: { Authorization: `Bearer ${stripeKey}` },
        // Only redirect-based methods need a return URL; the test card never redirects, so any URL will do.
        body: new URLSearchParams({ payment_method: TEST_PAYMENT_METHOD, return_url: "http://127.0.0.1/e2e" })
    })
    const body = (await response.json()) as { status?: string; error?: { message?: string } }

    expect(response.ok, body.error?.message).toBe(true)
    expect(["succeeded", "requires_capture"]).toContain(body.status)
}
