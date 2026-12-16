import { describe, expect, it } from "vitest"

import { getPasswordError } from "~~/shared/validation"

describe("getPasswordError", () => {
    it.each([
        ["", "api.password.required"],
        ["Ab!4567", "api.password.tooShort"],
        ["abcdefg!", "api.password.uppercase"],
        ["ABCDEFG!", "api.password.lowercase"],
        ["Abcdefg1", "api.password.special"],
        ["Abcd efg1", "api.password.special"]
    ])("rejects %j", (password, message) => {
        expect(getPasswordError(password)).toBe(message)
    })

    it.each(["Abcdefg!", "xYzw-k8pq-Lm2n-r7Tv", "Ünïcødé€pass"])("accepts %j", (password) => {
        expect(getPasswordError(password)).toBe("")
    })
})
