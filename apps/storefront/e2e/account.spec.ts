import { expect, gotoPage, test } from "./fixtures"

import type { Page } from "@playwright/test"

// Signing in and out each wait for the backend (sign-in or log-out, then a cart reload) one call after the other,
// which the local dev backend can take well over the default 15 seconds to answer.
const SESSION_CHANGE_TIMEOUT_MS = 45_000

const signInForm = (page: Page) => page.locator("form").filter({ has: page.locator('input[autocomplete="current-password"]') })

test.describe("account access", () => {
    for (const path of ["/account", "/account/orders", "/account/profile"]) {
        test(`a signed-out visitor opening ${path} is sent to sign in`, async ({ page }) => {
            await page.goto(path)

            await expect(page).toHaveURL(/\/signin$/)
            await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible()
        })
    }

    test("signing in with a wrong password shows an error and stays signed out", async ({ page }) => {
        await gotoPage(page, "/signin")
        const form = signInForm(page)

        await form.getByRole("textbox", { name: "Email" }).fill("e2e-nobody@example.test")
        await form.getByLabel("Password", { exact: true }).fill("not-the-password-1")
        await form.getByRole("button", { name: "Sign in" }).click()

        await expect(page.getByRole("alert").filter({ hasText: /\S/ }).first()).toBeVisible()
        await expect(page).toHaveURL(/\/signin$/)
    })

    test("a customer can sign in, see their account and log out", async ({ page }) => {
        // The same account the page check uses; created with the backend's seed-dev-users script.
        const email = process.env.PAGE_CHECK_CUSTOMER_EMAIL
        const password = process.env.PAGE_CHECK_CUSTOMER_PASSWORD
        test.skip(!email || !password, "PAGE_CHECK_CUSTOMER_EMAIL and PAGE_CHECK_CUSTOMER_PASSWORD are not set in apps/storefront/.env.")

        await gotoPage(page, "/signin")
        const form = signInForm(page)
        await form.getByRole("textbox", { name: "Email" }).fill(email ?? "")
        await form.getByLabel("Password", { exact: true }).fill(password ?? "")
        await form.getByRole("button", { name: "Sign in" }).click()

        await expect(page).not.toHaveURL(/\/signin$/, { timeout: SESSION_CHANGE_TIMEOUT_MS })
        await gotoPage(page, "/account/orders")
        await expect(page).toHaveURL(/\/account\/orders$/)

        await page.getByRole("button", { name: "Log out" }).click()
        await expect(page).not.toHaveURL(/\/account/, { timeout: SESSION_CHANGE_TIMEOUT_MS })
        await page.goto("/account")
        await expect(page).toHaveURL(/\/signin$/)
    })
})
