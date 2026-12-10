import { describe, expect, it } from "vitest"

import { getPasswordError } from "~~/shared/validation"

describe("getPasswordError", () => {
    it.each([
        ["", "Password is required"],
        ["Ab!4567", "Password must be at least 8 characters"],
        ["abcdefg!", "Password must include an uppercase letter"],
        ["ABCDEFG!", "Password must include a lowercase letter"],
        ["Abcdefg1", "Password must include a special character"],
        ["Abcd efg1", "Password must include a special character"]
    ])("rejects %j", (password, message) => {
        expect(getPasswordError(password)).toBe(message)
    })

    it.each(["Abcdefg!", "xYzw-k8pq-Lm2n-r7Tv", "Ünïcødé€pass"])("accepts %j", (password) => {
        expect(getPasswordError(password)).toBe("")
    })
})
