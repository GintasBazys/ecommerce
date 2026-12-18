
import en from "../i18n/locales/en.json" with { type: "json" }
import lt from "../i18n/locales/lt.json" with { type: "json" }
import { expect, gotoPage, test } from "./fixtures"

import type { APIRequestContext } from "@playwright/test"

// Help pages render their copy in a server island (LocaleIsland); each must come in the page's language.
const HELP_PAGES = [
    { id: "shipping", en: "/shipping", lt: "/lt/pristatymas" },
    { id: "returns", en: "/returns", lt: "/lt/grazinimas" },
    { id: "faq", en: "/faq", lt: "/lt/duk" },
    { id: "privacy", en: "/privacy", lt: "/lt/privatumo-politika" }
] as const

type Named = { id: string, name?: string, title?: string, handle?: string }

// What the storefront API answers in a language, as `$api` asks for it.
async function apiIn<T>(request: APIRequestContext, path: string, locale: string, query: Record<string, string> = {}): Promise<T> {
    const response = await request.get(path, { params: { ...query, locale } })
    expect(response.ok(), `${path} in ${locale}`).toBe(true)
    return response.json() as Promise<T>
}

// Records whose English text differs from their Lithuanian text, so a page showing the English one is caught.
function translatedPairs<T extends Named>(english: T[], lithuanian: T[], text: (item: T) => string | undefined) {
    const lithuanianById = new Map(lithuanian.map((item) => [item.id, item]))
    return english.flatMap((item) => {
        const translated = lithuanianById.get(item.id)
        const [en, lt] = [text(item), translated && text(translated)]
        return translated && en && lt && en !== lt ? [{ en, lt, lithuanian: translated }] : []
    })
}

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

    test("a category page on /lt shows the category's Lithuanian name when rendered on the server", async ({ page, request }) => {
        const [english, lithuanian] = await Promise.all([
            apiIn<Named[]>(request, "/api/categories/navigation", "en-US"),
            apiIn<Named[]>(request, "/api/categories/navigation", "lt-LT")
        ])
        const [category] = translatedPairs(english, lithuanian, (item) => item.name)
        test.skip(!category, "No category has a Lithuanian name of its own.")

        await gotoPage(page, `/lt/kategorija/${category!.lithuanian.handle}`)

        await expect(page.getByRole("heading", { level: 1 })).toHaveText(category!.lt)
    })

    test("special offers on /lt show the products' Lithuanian titles", async ({ page, request }) => {
        const { regions } = await apiIn<{ regions: Named[] }>(request, "/api/regions", "en-US")
        const query = { region_id: regions[0]?.id ?? "", limit: "48", offset: "0", sort: "newest" }
        const [english, lithuanian] = await Promise.all([
            apiIn<{ products: Named[] }>(request, "/api/products/on-sale", "en-US", query),
            apiIn<{ products: Named[] }>(request, "/api/products/on-sale", "lt-LT", query)
        ])
        const titles = translatedPairs(english.products, lithuanian.products, (item) => item.title)
        test.skip(!titles.length, "No sale product has a Lithuanian title of its own.")

        await gotoPage(page, "/lt/specialus-pasiulymai")

        const main = page.getByRole("main")
        await expect(main).toContainText(titles[0]!.lt)
        for (const { en } of titles) {
            await expect(main).not.toContainText(en)
        }
    })

    test("the language switcher opens the same page in the other language", async ({ page }) => {
        await gotoPage(page, "/about")

        await page.getByRole("link", { name: "Switch language to Lietuvių" }).first().click()

        await expect(page).toHaveURL(/\/lt\/apie-mus$/)
        await expect(page.locator("html")).toHaveAttribute("lang", "lt-LT")
    })

    test("a chosen language is remembered: English URLs opened later lead to it until English is chosen", async ({ page }) => {
        await gotoPage(page, "/about")
        await page.getByRole("link", { name: "Switch language to Lietuvių" }).first().click()
        await expect(page).toHaveURL(/\/lt\/apie-mus$/)

        // As in a new tab: an English URL opens in Lithuanian, on the translated path and with its query.
        await gotoPage(page, "/shipping?from=email")
        await expect(page).toHaveURL(/\/lt\/pristatymas\?from=email$/)

        await page.getByRole("link", { name: lt.language.switchTo.replace("{name}", "English") }).first().click()
        await expect(page).toHaveURL(/\/shipping\?from=email$/)
        await gotoPage(page, "/")
        await expect(page.locator("html")).toHaveAttribute("lang", "en-US")
    })

    test("opening a /lt page without choosing a language keeps English at /", async ({ page }) => {
        await gotoPage(page, "/lt/apie-mus")
        await gotoPage(page, "/")

        await expect(page).toHaveURL(/\/$/)
        await expect(page.locator("html")).toHaveAttribute("lang", "en-US")
    })

    test("a signed-out visitor opening /lt/paskyra is sent to the Lithuanian sign-in page", async ({ page }) => {
        await page.goto("/lt/paskyra")

        await expect(page).toHaveURL(/\/lt\/prisijungti$/)
    })

    test("the home page carousel speaks Lithuanian on /lt", async ({ page }) => {
        await gotoPage(page, "/lt")

        const carousel = page.locator(`[aria-roledescription="${lt.home.carousel}"]`)
        await expect(carousel).toBeVisible()
        await expect(page.getByRole("button", { name: /^Rodyti skaidrę 1:/ })).toBeVisible()
        await expect(page.locator('[aria-roledescription="carousel"]')).toHaveCount(0)
    })

    for (const help of HELP_PAGES) {
        test(`${help.lt} shows its island in Lithuanian, even after the English page was opened`, async ({ page }) => {
            // The English page first, so a cached English island would show on the Lithuanian one.
            await gotoPage(page, help.en)
            await expect(page.getByRole("heading", { level: 1 })).toHaveText(en.info.pages[help.id].title)

            await gotoPage(page, help.lt)
            await expect(page.getByRole("heading", { level: 1 })).toHaveText(lt.info.pages[help.id].title)
            await expect(page.getByRole("main")).not.toContainText(en.info.pages[help.id].intro)
        })
    }

    test("a product added on /lt shows in the cart drawer under its Lithuanian name and page", async ({ page }) => {
        await gotoPage(page, "/lt/kategorija/visos-prekes")
        const productPath = await page.getByRole("main").locator('a[href^="/lt/preke/"]:not([href*="gift-card"])').first().getAttribute("href")
        expect(productPath).toBeTruthy()

        await gotoPage(page, productPath ?? "")
        const title = (await page.getByRole("heading", { level: 1 }).innerText()).trim()
        await page.getByRole("main").getByRole("button", { name: lt.product.addToCart, exact: true }).first().click()

        // The cart has the page's language, so Medusa gives its line item the Lithuanian product title.
        const drawer = page.getByRole("dialog", { name: new RegExp(`^${lt.nav.cart}`) })
        await expect(drawer.locator(`a[href="${productPath}"]`).filter({ hasText: title }).first()).toBeVisible()
    })

    test("an English product handle under /lt redirects to the Lithuanian one", async ({ page, request }) => {
        await gotoPage(page, "/lt/kategorija/visos-prekes")
        const productPath = await page.getByRole("main").locator('a[href^="/lt/preke/"]').first().getAttribute("href") ?? ""
        await gotoPage(page, productPath)
        const englishUrl = await page.locator('link[rel="alternate"][hreflang="en-US"]').getAttribute("href") ?? ""
        const englishHandle = englishUrl.split("/product/")[1] ?? ""
        test.skip(englishHandle === productPath.split("/lt/preke/")[1], "This product has no Lithuanian handle of its own.")

        const response = await request.get(`/lt/preke/${englishHandle}`, { maxRedirects: 0 })

        expect(response.status()).toBe(301)
        expect(new URL(response.headers().location ?? "", "http://x").pathname).toBe(productPath)
    })

    test("the sitemap lists Lithuanian pages with their alternates, and robots.txt keeps the translated private paths out", async ({ request }) => {
        const sitemap = await (await request.get("/__sitemap__/lt-LT.xml")).text()
        expect(sitemap).toMatch(/<loc>[^<]*\/lt\/pristatymas<\/loc>/)
        expect(sitemap).toMatch(/hreflang="en-US" href="[^"]*\/shipping"/)
        expect(sitemap).not.toMatch(/\/lt\/paskyra/)

        const robots = await (await request.get("/robots.txt")).text()
        for (const path of ["/lt/paskyra", "/lt/krepselis", "/lt/atsiskaitymas", "/lt/prisijungti"]) {
            expect(robots).toContain(`Disallow: ${path}`)
        }
    })
})
