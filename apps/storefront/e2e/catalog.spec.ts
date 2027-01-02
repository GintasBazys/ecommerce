import { expect, findPhysicalProduct, gotoPage, openFirstCategory, test } from "./fixtures"

test.describe("catalog", () => {
    test("a shopper can go from the home page to a category and a product", async ({ page }) => {
        await gotoPage(page, "/")
        await openFirstCategory(page, "Shop by category", "/category/")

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

    test("the categories menu keeps its size and every link is reachable by keyboard", async ({ page }) => {
        await gotoPage(page, "/shipping")
        const toggle = page.getByRole("button", { name: "All categories" })
        await toggle.click()

        const menu = page.getByRole("navigation", { name: "Product categories" })
        const categories = menu.locator("> ul > li > a")
        await expect(categories.first()).toBeVisible()
        const box = await menu.boundingBox()

        // Resting on a category shows its pane, which ends in a link to the category itself, without resizing the menu.
        for (const category of (await categories.all()).slice(0, -1)) {
            const path = await category.getAttribute("href")
            await category.hover()
            await expect(menu.locator(`> ul > li > div a[href="${path}"]`)).toBeVisible()
            expect(await menu.boundingBox()).toEqual(box)
        }

        // Tab goes through each category, its subcategories and the next category.
        await toggle.focus()
        for (const link of await menu.locator("a").all()) {
            await page.keyboard.press("Tab")
            await expect(link).toBeFocused()
        }

        await page.keyboard.press("Escape")
        await expect(menu).toBeHidden()
        await expect(toggle).toBeFocused()
    })

    test("a shopper picks a category from the menu", async ({ page }) => {
        await gotoPage(page, "/shipping")
        await page.getByRole("button", { name: "All categories" }).click()

        const menu = page.getByRole("navigation", { name: "Product categories" })
        const link = menu.locator("> ul > li > a").first()
        const path = await link.getAttribute("href")
        await link.click()

        await expect(page).toHaveURL(new RegExp(`${path}$`))
        await expect(menu).toBeHidden()
    })

    test.describe("on a phone", () => {
        test.use({ viewport: { width: 412, height: 839 }, hasTouch: true, isMobile: true })

        test("a shopper picks a category from the menu drawer", async ({ page }) => {
            await gotoPage(page, "/shipping")
            await page.getByRole("button", { name: "Open menu" }).tap()

            const drawer = page.getByRole("dialog", { name: "Menu" })
            const link = drawer.getByRole("region", { name: "Categories" }).getByRole("link").first()
            const path = await link.getAttribute("href")
            await link.tap()

            await expect(page).toHaveURL(new RegExp(`${path}$`))
            await expect(drawer).toBeHidden()
        })
    })
})
