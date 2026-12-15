import { expect, findPhysicalProduct, gotoPage, test } from "./fixtures"

test.describe("catalog", () => {
    test("a shopper can go from the home page to a category and a product", async ({ page }) => {
        await gotoPage(page, "/")
        await page.getByRole("region", { name: "Shop by category" }).locator('a[href^="/category/"]').first().click()
        await expect(page).toHaveURL(/\/category\//)

        const productHeading = page.getByRole("main").getByRole("article").getByRole("heading", { level: 3 }).first()
        const productTitle = (await productHeading.innerText()).trim()
        await productHeading.click()

        await expect(page).toHaveURL(/\/product\//)
        await expect(page.getByRole("heading", { level: 1, name: productTitle })).toBeVisible()
        await expect(page.getByRole("main").getByText(/€\s?\d/).first()).toBeVisible()
        await expect(page.getByRole("main").getByRole("button", { name: "Add to cart", exact: true }).first()).toBeEnabled()
    })

    test("an unknown product shows the not-found page", async ({ page }) => {
        const response = await page.goto("/product/e2e-no-such-product")

        expect(response?.status()).toBe(404)
    })

    test("header search finds a product by name", async ({ page }) => {
        const product = await findPhysicalProduct(page)
        await gotoPage(page, "/")

        const search = page.getByRole("combobox", { name: "Search products" }).first()
        await search.fill(product.title)
        await search.press("Enter")

        await expect(page).toHaveURL(/\/search\?/)
        await expect(page.getByRole("main").getByRole("link", { name: product.title }).first()).toBeVisible()
    })

    test("a search with no matches says so", async ({ page }) => {
        await gotoPage(page, "/search?q=qqzzxxkkvv")

        await expect(page.getByRole("heading", { name: "No products found." })).toBeVisible()
    })
})
