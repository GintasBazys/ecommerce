
import en from "../i18n/locales/en.json" with { type: "json" }
import lt from "../i18n/locales/lt.json" with { type: "json" }
import { expect, gotoPage, test } from "./fixtures"

// Help pages render their copy in a server island (LocaleIsland); each must come in the page's language.
const HELP_PAGES = [
    { id: "shipping", en: "/shipping", lt: "/lt/pristatymas" },
    { id: "returns", en: "/returns", lt: "/lt/grazinimas" },
    { id: "faq", en: "/faq", lt: "/lt/duk" },
    { id: "privacy", en: "/privacy", lt: "/lt/privatumo-politika" }
] as const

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
