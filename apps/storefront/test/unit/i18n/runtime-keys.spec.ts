import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

import en from "../../../i18n/locales/en.json"
import lt from "../../../i18n/locales/lt.json"

import type { InfoPageContent } from "~/types/info-page"

import { INFO_PAGE_PATHS } from "~/composables/shared/useInfoPage"
import { SNACKBAR_TONES } from "~/composables/shared/useSnackbar"
import {
    formatFulfillmentStatus,
    formatPaymentStatus,
    formatStorefrontOrderStatus,
    FULFILLMENT_STATUS,
    ORDER_STATUS,
    PAYMENT_STATUS
} from "~/enumerators/order"

// Message keys built at runtime from a value (`orders.status.${key}`), which messages.spec.ts cannot see in the
// source. Each must exist in both languages for every value it can be built from.
type Messages = { [key: string]: string | Messages }

function message(messages: Messages, key: string): unknown {
    return key.split(".").reduce<unknown>((node, part) => (node as Messages | undefined)?.[part], messages)
}

function missingIn(keys: Iterable<string>): string[] {
    return [...new Set(keys)].flatMap((key) =>
        [["en", en], ["lt", lt]].filter(([, messages]) => typeof message(messages as Messages, key) !== "string").map(([name]) => `${name}: ${key}`))
}

// A `t` that only records the keys it is asked for.
function recordingT(): { t: (key: string) => string, keys: string[] } {
    const keys: string[] = []
    return { keys, t: (key: string) => { keys.push(key); return key } }
}

describe("message keys built at runtime", () => {
    it("exist for every order, payment and fulfillment status", () => {
        const { t, keys } = recordingT()
        const statuses = [...Object.values(ORDER_STATUS), null]
        const payments = [...Object.values(PAYMENT_STATUS), null]
        const fulfillments = [...Object.values(FULFILLMENT_STATUS), null]

        payments.forEach((status) => formatPaymentStatus(status, t))
        fulfillments.forEach((status) => formatFulfillmentStatus(status, t))
        formatStorefrontOrderStatus(null, t)
        for (const status of statuses) {
            for (const payment_status of payments) {
                for (const fulfillment_status of fulfillments) {
                    formatStorefrontOrderStatus({ status, payment_status, fulfillment_status }, t)
                }
            }
        }

        expect(keys.length).toBeGreaterThan(0)
        expect(missingIn(keys)).toEqual([])
    })

    it("exist for every info page", () => {
        const fields: (keyof Omit<InfoPageContent, "path">)[] = ["title", "metaTitle", "description", "breadcrumbLabel", "intro"]
        const keys = Object.keys(INFO_PAGE_PATHS).flatMap((id) => fields.map((field) => `info.pages.${id}.${field}`))

        expect(missingIn(keys)).toEqual([])
    })

    it("exist for every snackbar tone", () => {
        expect(missingIn(SNACKBAR_TONES.map((tone) => `snackbar.${tone}`))).toEqual([])
    })

    it("exist for every quantity control, with and without the item's name", () => {
        const stepper = readFileSync(fileURLToPath(new URL("../../../app/components/Shared/QuantityStepper.vue", import.meta.url)), "utf8")
        const controls = [...stepper.matchAll(/controlLabel\('(\w+)'\)/g)].map((match) => match[1]!)

        expect(controls.length).toBeGreaterThan(0)
        expect(missingIn(controls.flatMap((control) => [`quantity.${control}`, `quantity.${control}For`]))).toEqual([])
    })
})
