import { expect, gotoPage, test } from "./fixtures"

test.describe("Lithuanian storefront", () => {
    test("a shopper browses from /lt to a category and a product on Lithuanian paths", async ({ page }) => {
        await gotoPage(page, "/lt")
        await expect(page.locator("html")).toHaveAttribute("lang", "lt-LT")

        await page.getByRole("region", { name: "Prekės pagal kategoriją" }).locator('a[href^="/lt/kategorija/"]').first().click()
        await expect(page).toHaveURL(/\/lt\/kategorija\//)

        await page.getByRole("main").getByRole("article").getByRole("heading", { level: 3 }).first().click()
        await expect(page).toHaveURL(/\/lt\/preke\//)
        await expect(page.locator('link[rel="alternate"][hreflang="en-US"]')).toHaveAttribute("href", /\/product\//)
    })

    test("the language switcher opens the same page in the other language", async ({ page }) => {
        await gotoPage(page, "/about")

        await page.getByRole("link", { name: "Switch language to Lietuvių" }).first().click()

        await expect(page).toHaveURL(/\/lt\/apie-mus$/)
        await expect(page.locator("html")).toHaveAttribute("lang", "lt-LT")
    })

    test("a signed-out visitor opening /lt/paskyra is sent to the Lithuanian sign-in page", async ({ page }) => {
        await page.goto("/lt/paskyra")

        await expect(page).toHaveURL(/\/lt\/prisijungti$/)
    })
})
