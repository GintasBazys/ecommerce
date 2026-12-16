import { readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

import { LOCALIZED_PAGES, withLithuanianPaths } from "~~/i18n/pages"

const pagesDir = fileURLToPath(new URL("../../../app/pages", import.meta.url))

function pageKeys(): string[] {
    return readdirSync(pagesDir, { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".vue"))
        .map((file) => file.replace(/\.vue$/, ""))
}

describe("localized page paths", () => {
    it("names a Lithuanian path for every page except the 404 catch-all", () => {
        const missing = pageKeys().filter((key) => key !== "[...404]" && !(key in LOCALIZED_PAGES))

        expect(missing).toEqual([])
    })

    it("keeps each page's English path and its dynamic segments in both languages", () => {
        for (const { en, lt } of Object.values(LOCALIZED_PAGES)) {
            const enParams = en.match(/\[[^\]]+\]/g) ?? []
            const ltParams = lt.match(/\[[^\]]+\]/g) ?? []

            expect(ltParams).toEqual(enParams)
        }
    })

    it("adds the translated /lt form of each path pattern", () => {
        expect(withLithuanianPaths(["/account", "/account/**", "/register/**", "/signin"])).toEqual([
            "/account",
            "/account/**",
            "/register/**",
            "/signin",
            "/lt/paskyra",
            "/lt/paskyra/**",
            "/lt/registracija/**",
            "/lt/prisijungti"
        ])
    })
})
