import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

import { describe, expect, it } from "vitest"

import en from "../../../i18n/locales/en.json"
import lt from "../../../i18n/locales/lt.json"
import { lithuanianPlural } from "../../../i18n/plurals"

type Messages = { [key: string]: string | Messages }

const ROOT = join(__dirname, "../../..")

function flatten(messages: Messages, prefix = ""): Map<string, string> {
    const entries = new Map<string, string>()
    for (const [key, value] of Object.entries(messages)) {
        const path = prefix ? `${prefix}.${key}` : key
        if (typeof value === "string") {
            entries.set(path, value)
        } else {
            for (const [nested, text] of flatten(value, path)) {
                entries.set(nested, text)
            }
        }
    }
    return entries
}

function placeholders(message: string): string[] {
    return [...new Set([...message.matchAll(/\{(\w+)\}/g)].map((match) => match[1]!))].sort()
}

function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name)
        if (statSync(path).isDirectory()) {
            return sourceFiles(path)
        }
        return /\.(vue|ts)$/.test(name) ? [path] : []
    })
}

const english = flatten(en as Messages)
const lithuanian = flatten(lt as Messages)

describe("i18n messages", () => {
    it("has every message in both languages", () => {
        expect([...lithuanian.keys()].sort()).toEqual([...english.keys()].sort())
    })

    it("uses the same placeholders in both languages", () => {
        const mismatched = [...english].filter(([key, text]) => placeholders(text).join() !== placeholders(lithuanian.get(key) ?? "").join())
        expect(mismatched.map(([key]) => key)).toEqual([])
    })

    it("gives plural messages two English forms and three Lithuanian ones", () => {
        const plurals = [...english].filter(([, text]) => text.includes(" | "))
        const wrong = plurals.filter(([key, text]) => text.split(" | ").length !== 2 || lithuanian.get(key)?.split(" | ").length !== 3)
        expect(wrong.map(([key]) => key)).toEqual([])
    })

    // Literal keys only: t("cart.total"), $t('cart.total'), keypath="cart.total" and server keys such as
    // customerError(400, "api.cart.promoRequired"). Keys built at runtime are checked by the pages that use them.
    it("has a message for every key the code uses", () => {
        const keyPattern = /(?:\bt|\$t)\(\s*["'`]([\w.]+)["'`]|keypath="([\w.]+)"|["'](api\.[\w.]+)["']/g
        const missing: string[] = []

        for (const file of ["app", "server", "shared"].flatMap((dir) => sourceFiles(join(ROOT, dir)))) {
            for (const match of readFileSync(file, "utf8").matchAll(keyPattern)) {
                const key = match[1] ?? match[2] ?? match[3]!
                if (!english.has(key)) {
                    missing.push(`${relative(ROOT, file)}: ${key}`)
                }
            }
        }

        expect(missing).toEqual([])
    })
})

describe("lithuanianPlural", () => {
    it.each([
        [1, 0],
        [21, 0],
        [101, 0],
        [2, 1],
        [9, 1],
        [22, 1],
        [0, 2],
        [10, 2],
        [11, 2],
        [12, 2],
        [19, 2],
        [20, 2],
        [111, 2]
    ])("puts %i in form %i", (count, form) => {
        expect(lithuanianPlural(count)).toBe(form)
    })
})
