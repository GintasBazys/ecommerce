import { describe, expect, it } from "vitest"

import { toPlainText } from "~~/shared/plainText"

describe("toPlainText", () => {
    it("strips tags and collapses whitespace", () => {
        expect(toPlainText("<p>Soft&nbsp;cotton</p>\n<ul><li>Relaxed fit</li></ul>")).toBe("Soft cotton Relaxed fit")
    })

    it("decodes common entities", () => {
        expect(toPlainText("Salt &amp; pepper &quot;set&quot;")).toBe('Salt & pepper "set"')
    })

    it("returns an empty string for missing text", () => {
        expect(toPlainText(null)).toBe("")
        expect(toPlainText(undefined)).toBe("")
        expect(toPlainText("   ")).toBe("")
    })
})
