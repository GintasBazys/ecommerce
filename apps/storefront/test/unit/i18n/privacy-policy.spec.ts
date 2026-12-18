import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

import { PRIVACY_SECTION_LABELS } from "~/utils/privacyPolicySections"

// The ids of a policy component's section headings, in order.
function sectionIds(component: string): string[] {
    const source = readFileSync(fileURLToPath(new URL(`../../../app/components/Content/${component}`, import.meta.url)), "utf8")
    return [...source.matchAll(/<h2[^>]*\sid="([^"]+)"/g)].map((match) => match[1]!)
}

// The policy is one component per language (islands/PrivacyContent.vue); the side rail links to its sections by id.
describe("privacy policy", () => {
    it("has the same sections in both languages, in the order the side rail lists them", () => {
        const railIds = Object.keys(PRIVACY_SECTION_LABELS.en)

        expect(sectionIds("PrivacyPolicyEn.vue")).toEqual(railIds)
        expect(sectionIds("PrivacyPolicyLt.vue")).toEqual(railIds)
    })
})
