import { test as base, expect, type Locator, type Page } from "@playwright/test"

// Gift cards skip shipping, so flows that need a delivery address use a physical product instead.
const GIFT_CARD_HANDLE = /gift-card/
// Search needs a few characters, so products with very short placeholder titles are skipped.
const MIN_TITLE_LENGTH = 4
const ALL_PRODUCTS_PATH = "/category/all-products"

export type ShopProduct = { path: string; title: string }

export const test = base.extend<{ consent: undefined }>({
    consent: [
        async ({ context, baseURL }, use) => {
            // Answering the consent banner up front keeps it from covering controls and keeps analytics off.
            await context.addCookies([{ name: "cookie_consent", value: "declined", url: baseURL ?? "" }])
            await use(undefined)
        },
        { auto: true }
    ]
})

export { expect }

// Waits until Nuxt has finished hydrating. Pages are server-rendered, so before that a click or Enter does nothing or
// submits a form natively. The Vue app itself exists earlier, while the page's own components are still on their way.
async function waitForHydration(page: Page) {
    await page.waitForFunction(() => {
        const root = document.querySelector("#__nuxt") as { __vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating?: boolean } } } } } | null
        return root?.__vue_app__?.config.globalProperties.$nuxt?.isHydrating === false
    })
}

export async function gotoPage(page: Page, path: string) {
    await page.goto(path)
    await waitForHydration(page)
}

// Opens the first category from the home page and waits until its page has replaced the home page. The URL changes
// before that, while the home page still shows product cards of its own.
export async function openFirstCategory(page: Page, sectionName: string, categoryPath: string) {
    const section = page.getByRole("region", { name: sectionName })
    await section.locator(`a[href^="${categoryPath}"]`).first().click()
    await expect(section).toBeHidden()
    expect(new URL(page.url()).pathname).toContain(categoryPath)
}

// Finds a physical product on the all-products listing, so the tests do not depend on fixed catalog handles.
// E2E_PRODUCT_PATH (for example /product/linen-pants) picks one instead.
export async function findPhysicalProduct(page: Page): Promise<ShopProduct> {
    const fixedPath = process.env.E2E_PRODUCT_PATH

    if (fixedPath) {
        await gotoPage(page, fixedPath)

        return { path: fixedPath, title: (await page.getByRole("heading", { level: 1 }).innerText()).trim() }
    }

    await gotoPage(page, ALL_PRODUCTS_PATH)
    const links = page.getByRole("main").locator('a[href^="/product/"]')
    await expect(links.first()).toBeVisible()

    for (const link of await links.all()) {
        const path = await link.getAttribute("href")
        const title = (await link.innerText()).trim()

        if (path && title.length >= MIN_TITLE_LENGTH && !GIFT_CARD_HANDLE.test(path)) {
            return { path, title }
        }
    }

    throw new Error(`No physical product found on ${ALL_PRODUCTS_PATH}. Seed the catalog first.`)
}

// The cart drawer. In development Nuxt DevTools adds a dialog of its own, so the drawer is found by its name.
function cartDrawer(page: Page): Locator {
    return page.getByRole("dialog", { name: /^Cart/ })
}

// Opens a product page, adds the preselected variant to the cart and waits for the drawer to show it. It clicks
// as soon as the page is interactive, before the cart has loaded on a first visit, as a quick shopper would.
export async function addToCart(page: Page, product: ShopProduct) {
    await gotoPage(page, product.path)
    await expect(page.getByRole("heading", { level: 1, name: product.title })).toBeVisible()
    await page.getByRole("main").getByRole("button", { name: "Add to cart", exact: true }).first().click()

    const drawer = cartDrawer(page)
    await expect(drawer.getByRole("link", { name: product.title })).toBeVisible()

    return drawer
}
