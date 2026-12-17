import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

const componentsDir = fileURLToPath(new URL("../../../app/components", import.meta.url))

function source(path: string): string {
    return readFileSync(`${componentsDir}/${path}`, "utf8")
}

function sectionIds(path: string): string[] {
    return [...source(path).matchAll(/<h2[^>]*\sid="([^"]+)"/g)].map((match) => match[1]!)
}

// The policy is one component per language (islands/PrivacyContent.vue); the side rail links to its sections by id.
describe("privacy policy", () => {
    it("has the same sections in both languages, in the order the side rail lists them", () => {
        const island = source("islands/PrivacyContent.vue")
        const labelsBlock = island.match(/en: \{([^}]*)\}/)?.[1] ?? ""
        const railIds = [...labelsBlock.matchAll(/^\s*"?([\w-]+)"?:/gm)].map((match) => match[1])

        expect(railIds.length).toBeGreaterThan(0)
        expect(sectionIds("Content/PrivacyPolicyEn.vue")).toEqual(railIds)
        expect(sectionIds("Content/PrivacyPolicyLt.vue")).toEqual(railIds)
    })
})
