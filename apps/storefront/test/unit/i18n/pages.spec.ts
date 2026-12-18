import { readdirSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

import { isIndexablePage, LOCALIZED_PAGES, NOINDEX_PATHS, pageRouteName, PAGES, PRIVATE_PATHS } from "~~/i18n/pages"

const pagesDir = fileURLToPath(new URL("../../../app/pages", import.meta.url))

function pageKeys(): string[] {
    return readdirSync(pagesDir, { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".vue"))
        .map((file) => file.replace(/\.vue$/, ""))
}

describe("localized page paths", () => {
    it("names a Lithuanian path for every page except the 404 catch-all", () => {
        const missing = pageKeys().filter((key) => key !== "[...404]" && !(key in PAGES))

        expect(missing).toEqual([])
    })

    it("takes each page's file route as its English path", () => {
        expect(LOCALIZED_PAGES.index).toEqual({ en: "/", lt: "/" })
        expect(LOCALIZED_PAGES["account/orders/index"]).toEqual({ en: "/account/orders", lt: "/paskyra/uzsakymai" })
        expect(LOCALIZED_PAGES["product/[id]"]).toEqual({ en: "/product/[id]", lt: "/preke/[id]" })
    })

    it("keeps each page's dynamic segments in both languages", () => {
        for (const [key, { lt }] of Object.entries(PAGES)) {
            expect(lt.match(/\[[^\]]+\]/g) ?? []).toEqual(key.match(/\[[^\]]+\]/g) ?? [])
        }
    })

    it("marks every page whose own robots meta says noindex", () => {
        const unmarked = pageKeys().filter((key) => {
            const source = readFileSync(`${pagesDir}/${key}.vue`, "utf8")
            return /name: "robots"[^}]*noindex/.test(source) && !PAGES[key]?.robots
        })

        expect(unmarked).toEqual([])
    })

    it("lists the static paths of marked pages in both languages", () => {
        expect(PRIVATE_PATHS).toEqual(expect.arrayContaining(["/account/orders", "/lt/paskyra/uzsakymai", "/signin", "/lt/prisijungti"]))
        expect(NOINDEX_PATHS).toEqual(expect.arrayContaining(["/search", "/lt/paieska"]))
        expect([...PRIVATE_PATHS, ...NOINDEX_PATHS].filter((path) => path.includes("["))).toEqual([])
        expect(NOINDEX_PATHS).not.toContain("/signin")
    })
})

describe("indexable pages", () => {
    it("names each page's route the way Nuxt does", () => {
        expect(pageRouteName("index")).toBe("index")
        expect(pageRouteName("account/orders/index")).toBe("account-orders")
        expect(pageRouteName("account/orders/[id]")).toBe("account-orders-id")
        expect(pageRouteName("blog/category/[slug]")).toBe("blog-category-slug")
    })

    it("indexes public pages only", () => {
        expect(isIndexablePage("product-id")).toBe(true)
        expect(isIndexablePage("index")).toBe(true)
        expect(isIndexablePage("account-orders")).toBe(false)
        expect(isIndexablePage("search")).toBe(false)
        expect(isIndexablePage("404")).toBe(false)
        expect(isIndexablePage(undefined)).toBe(false)
    })
})
