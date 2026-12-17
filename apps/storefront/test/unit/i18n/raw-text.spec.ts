import { readdirSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

// Text a shopper sees or hears must come from the message files ($t), or it stays English on /lt. This finds
// hard-coded words in templates: text between tags and the attributes screen readers announce or browsers show.
const appDir = fileURLToPath(new URL("../../../app", import.meta.url))

// One component per language, written in that language (islands/PrivacyContent.vue picks one).
const PER_LANGUAGE_COMPONENTS = new Set(["components/Content/PrivacyPolicyEn.vue", "components/Content/PrivacyPolicyLt.vue"])
// The shop's name, the same in every language.
const ALLOWED_VALUES = new Set(["Medusa Commerce"])
const TEXT_ATTRIBUTES = "aria-label|aria-roledescription|aria-description|aria-valuetext|alt|title|placeholder|label"

// A static value with a word in it, other than an email or id example ("name@example.com", "order_…").
function hasWord(value: string): boolean {
    const text = value.trim()
    return /\p{L}{2,}/u.test(text) && !ALLOWED_VALUES.has(text) && !/[@_]/.test(text)
}

// A string literal in a bound expression that is words rather than a key or argument ("quantity"): a space between
// letters, or a capitalized word.
function isWords(value: string): boolean {
    const text = value.trim()
    return !ALLOWED_VALUES.has(text) && !text.includes("@") && (/\p{L}\s+\p{L}/u.test(text) || /^\p{Lu}\p{Ll}+/u.test(text))
}

function templateOf(source: string): string {
    return (source.match(/<template>([\s\S]*)<\/template>/)?.[1] ?? "").replace(/<!--[\s\S]*?-->/g, "")
}

function rawText(template: string): string[] {
    const found: string[] = []

    for (const [match, , value = ""] of template.matchAll(new RegExp(`(?<![:\\w-])(${TEXT_ATTRIBUTES})="([^"]*)"`, "g"))) {
        if (hasWord(value)) {found.push(match)}
    }

    for (const [match, , expression = ""] of template.matchAll(new RegExp(`(?::|v-bind:)(${TEXT_ATTRIBUTES})="([^"]*)"`, "g"))) {
        // String literals in the bound expression, without message keys and with template placeholders removed.
        const withoutKeys = expression.replace(/\$?t\(\s*'[^']*'/g, "")
        const literals = [
            ...[...withoutKeys.matchAll(/'([^']*)'/g)].map((literal) => literal[1] ?? ""),
            ...[...withoutKeys.matchAll(/`([^`]*)`/g)].map((literal) => (literal[1] ?? "").replace(/\$\{[^}]*\}/g, " "))
        ]
        if (literals.some(isWords)) {found.push(match)}
    }

    for (const [, text = ""] of template.matchAll(/>([^<>{}]*?)</g)) {
        if (/\p{L}{2,}/u.test(text) && !ALLOWED_VALUES.has(text.trim())) {found.push(text.trim())}
    }

    return found
}

describe("templates", () => {
    it("have no hard-coded text, only translated messages", () => {
        const files = readdirSync(appDir, { recursive: true, encoding: "utf8" })
            .filter((file) => file.endsWith(".vue") && !PER_LANGUAGE_COMPONENTS.has(file))
        const found = files.flatMap((file) =>
            rawText(templateOf(readFileSync(`${appDir}/${file}`, "utf8"))).map((text) => `${file}: ${text}`))

        expect(found).toEqual([])
    })

    it("would catch the hard-coded labels this test was written for", () => {
        expect(rawText(':aria-label="`Show slide ${index + 1}: ${slide.title}`"')).toHaveLength(1)
        expect(rawText(":alt=\"product.title || 'Product image'\"")).toHaveLength(1)
        expect(rawText('aria-roledescription="carousel"')).toHaveLength(1)
        expect(rawText('<span>Sale</span>')).toHaveLength(1)
        expect(rawText(":aria-label=\"$t('home.showSlide', { number: 1 })\"")).toHaveLength(0)
        expect(rawText(":aria-label=\"controlLabel('quantity')\"")).toHaveLength(0)
    })
})
