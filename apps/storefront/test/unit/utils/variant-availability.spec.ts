import { describe, expect, it } from "vitest"

import { canRequestRestock } from "~~/shared/variant-availability"

describe("canRequestRestock", () => {
    it.each([
        ["a sold-out, inventory-managed variant", { id: "v1", manage_inventory: true, inventory_quantity: 0 }, true],
        ["a sold-out variant with default inventory settings", { id: "v1", inventory_quantity: 0 }, true],
        ["an in-stock variant", { id: "v1", manage_inventory: true, inventory_quantity: 2 }, false],
        ["an untracked variant", { id: "v1", manage_inventory: false, inventory_quantity: 0 }, false],
        ["a backorderable variant", { id: "v1", manage_inventory: true, allow_backorder: true, inventory_quantity: 0 }, false],
        ["a variant with unknown stock", { id: "v1", manage_inventory: true }, false],
        ["a variant without an id", { manage_inventory: true, inventory_quantity: 0 }, false],
        ["a missing variant", null, false]
    ])("returns the expected result for %s", (_name, variant, expected) => {
        expect(canRequestRestock(variant)).toBe(expected)
    })
})
