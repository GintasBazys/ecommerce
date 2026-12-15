import { addToCart, expect, findPhysicalProduct, gotoPage, test } from "./fixtures"

test.describe("cart", () => {
    test("adding a product opens the cart drawer with the item and a checkout link", async ({ page }) => {
        const product = await findPhysicalProduct(page)
        const drawer = await addToCart(page, product)

        await expect(drawer.getByRole("heading", { name: "Cart (1)" })).toBeVisible()
        await expect(drawer.getByRole("spinbutton", { name: `Quantity for ${product.title}` })).toHaveValue("1")
        await expect(drawer.getByRole("link", { name: "Checkout" })).toHaveAttribute("href", "/checkout")

        await drawer.getByRole("button", { name: "Close cart" }).click()
        await expect(drawer).toBeHidden()
    })

    test("the cart keeps its items across a reload and updates quantity and total", async ({ page }) => {
        const product = await findPhysicalProduct(page)
        await addToCart(page, product)

        await gotoPage(page, "/cart")
        const items = page.getByRole("region", { name: "Cart items" })
        const quantity = items.getByRole("spinbutton", { name: `Quantity for ${product.title}` })
        await expect(quantity).toHaveValue("1")

        const summary = page.getByRole("region", { name: "Order summary" })
        const total = summary.getByRole("definition").last()
        const totalForOne = await total.innerText()

        // Quantity changes are saved after a short pause, so the test waits for the save before checking the total.
        const saved = page.waitForResponse((response) => /^\/api\/cart\/line-items\/[^/]+\/[^/]+$/.test(new URL(response.url()).pathname) && response.ok())
        await items.getByRole("button", { name: `Increase quantity for ${product.title}` }).click()
        await expect(quantity).toHaveValue("2")
        await saved
        await expect(total).not.toHaveText(totalForOne)
        await expect(total).not.toContainText("Updating total")

        await page.reload()
        await expect(page.getByRole("region", { name: "Cart items" }).getByRole("spinbutton", { name: `Quantity for ${product.title}` })).toHaveValue("2")
    })

    test("removing the last item leaves an empty cart", async ({ page }) => {
        const product = await findPhysicalProduct(page)
        await addToCart(page, product)

        await gotoPage(page, "/cart")
        await page.getByRole("button", { name: `Remove ${product.title} from cart` }).click()

        await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible()
        await page.reload()
        await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible()
    })
})
