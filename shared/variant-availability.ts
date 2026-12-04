export type VariantAvailability = {
    id?: string | null
    manage_inventory?: boolean | null
    allow_backorder?: boolean | null
    inventory_quantity?: number | null
}

export function isVariantAvailable(variant: VariantAvailability | null | undefined): boolean {
    return Boolean(variant?.id && (variant.manage_inventory === false || variant.allow_backorder === true ||
        (typeof variant.inventory_quantity === "number" && variant.inventory_quantity > 0)))
}

export function canRequestRestock(variant: VariantAvailability | null | undefined): boolean {
    return Boolean(variant?.id && variant.manage_inventory !== false && variant.allow_backorder !== true &&
        typeof variant.inventory_quantity === "number" && variant.inventory_quantity <= 0)
}

export function isProductInStock(product: { variants?: VariantAvailability[] | null }): boolean {
    return (product.variants ?? []).some(isVariantAvailable)
}
