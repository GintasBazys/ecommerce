import { describe, expect, it } from "vitest"

import type { ProductDTO, ProductVariantDTO } from "@medusajs/types"

import { findVariantForOptionValue, getProductOptionGroups, getProductOptions } from "~/utils/productOptions"

function variant(id: string, size: string, colour: string, stock: number): ProductVariantDTO {
    return {
        id,
        title: `${size} / ${colour}`,
        manage_inventory: true,
        inventory_quantity: stock,
        options: [
            { value: size, option_id: "opt_size" },
            { value: colour, option_id: "opt_colour" }
        ]
    } as unknown as ProductVariantDTO
}

const product = {
    options: [
        { id: "opt_size", title: "Size", values: [{ value: "S" }, { value: "M" }, { value: "L" }, { value: "XL" }] },
        { id: "opt_colour", title: "Colour", values: [{ value: "Grey" }, { value: "Black" }] }
    ]
} as unknown as ProductDTO

const variants = [variant("s-grey", "S", "Grey", 3), variant("m-grey", "M", "Grey", 0), variant("m-black", "M", "Black", 2), variant("l-black", "L", "Black", 1)]

describe("getProductOptions", () => {
    it("keeps the product's option order and drops values no variant uses", () => {
        expect(getProductOptions(product, variants)).toEqual([
            { id: "opt_size", title: "Size", values: ["S", "M", "L"] },
            { id: "opt_colour", title: "Colour", values: ["Grey", "Black"] }
        ])
    })

    it("falls back to variant titles when variants have no option values", () => {
        const plain = [{ id: "v1", title: "One size" }, { id: "v2", title: "Gift box" }] as ProductVariantDTO[]
        expect(getProductOptions({ options: [] } as unknown as ProductDTO, plain)).toEqual([{ id: "variant-title", title: "Option", values: ["One size", "Gift box"] }])
    })
})

describe("getProductOptionGroups", () => {
    it("marks the selected values and which values can be ordered with the other selections", () => {
        const options = getProductOptions(product, variants)
        const [size, colour] = getProductOptionGroups(options, variants, variants[0]!)

        expect(size).toMatchObject({ title: "Size", selectedValue: "S" })
        // With Grey selected, M is sold out and L only exists in Black.
        expect(size!.values).toEqual([
            { value: "S", selected: true, available: true },
            { value: "M", selected: false, available: false },
            { value: "L", selected: false, available: false }
        ])
        expect(colour!.values.map(({ value, available }) => [value, available])).toEqual([["Grey", true], ["Black", false]])
    })
})

describe("findVariantForOptionValue", () => {
    const options = getProductOptions(product, variants)

    it("keeps the other selected values when that variant exists, even if sold out", () => {
        expect(findVariantForOptionValue(options, variants, variants[0]!, "opt_size", "M")?.id).toBe("m-grey")
    })

    it("otherwise switches to an orderable variant with the picked value", () => {
        expect(findVariantForOptionValue(options, variants, variants[0]!, "opt_size", "L")?.id).toBe("l-black")
        expect(findVariantForOptionValue(options, variants, variants[0]!, "opt_colour", "Black")?.id).toBe("m-black")
    })
})
