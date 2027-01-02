import { describe, expect, it } from "vitest"

import type { NavigationCategory } from "~/types/navigation"

import { getCategoryGroups, getTopLevelCategories } from "~/utils/categories"

function category(id: string, parentId: string | null = null): NavigationCategory {
    return { id, handle: id, name: id, parentId }
}

describe("getTopLevelCategories", () => {
    it("keeps categories without a parent and drops children of listed categories", () => {
        const categories = [category("shirts"), category("t-shirts", "shirts"), category("pants")]

        expect(getTopLevelCategories(categories).map(({ id }) => id)).toEqual(["shirts", "pants"])
    })

    it("treats categories whose parent is not listed as top level", () => {
        const categories = [category("hoodies", "missing-parent"), category("caps")]

        expect(getTopLevelCategories(categories).map(({ id }) => id)).toEqual(["hoodies", "caps"])
    })
})

describe("getCategoryGroups", () => {
    it("puts subcategories under their parent, wherever they are in the list", () => {
        const groups = getCategoryGroups([category("t-shirts", "shirts"), category("shirts"), category("merch")])

        expect(groups.map((group) => [group.category.id, group.children.map(({ id }) => id)])).toEqual([
            ["shirts", ["t-shirts"]],
            ["merch", []]
        ])
    })
})
