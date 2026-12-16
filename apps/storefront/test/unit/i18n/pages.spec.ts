import { readdirSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

import { NOINDEX_PATHS, PAGES, PRIVATE_PATHS } from "~~/i18n/pages"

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

    it("keeps each page's file route as its English path and its dynamic segments in both languages", () => {
        for (const [key, { en, lt }] of Object.entries(PAGES)) {
            expect(en).toBe(`/${key.replace(/(^|\/)index$/, "")}`)
            expect(lt.match(/\[[^\]]+\]/g) ?? []).toEqual(en.match(/\[[^\]]+\]/g) ?? [])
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
