import type { NavigationCategory } from "~/types/navigation"

// Categories whose parent is missing from the list are treated as top level, so a flat list still works.
export function getTopLevelCategories(categories: NavigationCategory[]): NavigationCategory[] {
    const ids = new Set(categories.map((category) => category.id))
    return categories.filter((category) => !category.parentId || !ids.has(category.parentId))
}

export function getChildCategories(categories: NavigationCategory[], parentId: string): NavigationCategory[] {
    return categories.filter((category) => category.parentId === parentId)
}

export type CategoryGroup = { category: NavigationCategory; children: NavigationCategory[] }

// Each top-level category with its subcategories: the two levels the header menus show.
export function getCategoryGroups(categories: NavigationCategory[]): CategoryGroup[] {
    return getTopLevelCategories(categories).map((category) => ({ category, children: getChildCategories(categories, category.id) }))
}
