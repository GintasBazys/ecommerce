import type { VariantAvailability } from "~~/shared/variant-availability"

// What a product card (app/components/Product/ProductCard.vue) reads from a product. Whole Medusa products
// carry every image, category, collection, variant column and a large price object, so the routes that only
// feed cards cut products down to this with toProductCard and pages do not carry the rest in their payload.
// A whole ProductDTO still fits this type, so the card also renders products fetched for other uses.

// The price fields the storefront reads from a variant's calculated_price (useProductPrice).
export type VariantPrice = {
    calculated_amount?: number | null
    calculated_amount_with_tax?: number | null
    calculated_amount_without_tax?: number | null
    original_amount?: number | null
    currency_code?: string | null
    is_calculated_price_tax_inclusive?: boolean | null
    // Only a "sale" price list makes an offer (isSalePrice).
    calculated_price?: { price_list_type?: string | null } | null
}

export type ProductCardVariant = VariantAvailability & {
    id: string
    title?: string | null
    calculated_price?: VariantPrice | null
}

export type ProductCardProduct = {
    id: string
    title?: string | null
    handle?: string | null
    thumbnail?: string | null
    subtitle?: string | null
    description?: string | null
    // The card falls back to the first image when there is no thumbnail.
    images?: { url: string }[] | null
    metadata?: { averageRating?: unknown } | null
    variants?: ProductCardVariant[] | null
}

// The Medusa store API fields a card needs, for routes that fetch products only to show them as cards.
export const PRODUCT_CARD_FIELDS = [
    "id",
    "title",
    "handle",
    "thumbnail",
    "subtitle",
    "description",
    "images.url",
    "+metadata",
    "variants.id",
    "variants.title",
    "*variants.calculated_price",
    "+variants.inventory_quantity",
    "+variants.manage_inventory",
    "+variants.allow_backorder"
].join(",")

function toCardPrice(price: VariantPrice | null | undefined): VariantPrice | null {
    if (!price) {
        return null
    }

    return {
        calculated_amount: price.calculated_amount,
        calculated_amount_with_tax: price.calculated_amount_with_tax,
        calculated_amount_without_tax: price.calculated_amount_without_tax,
        original_amount: price.original_amount,
        currency_code: price.currency_code,
        is_calculated_price_tax_inclusive: price.is_calculated_price_tax_inclusive,
        calculated_price: { price_list_type: price.calculated_price?.price_list_type ?? null }
    }
}

// Copies only what the card reads; whatever else Medusa sent is dropped.
export function toProductCard(product: ProductCardProduct): ProductCardProduct {
    const averageRating = product.metadata?.averageRating
    const firstImage = product.images?.[0]

    return {
        id: product.id,
        title: product.title,
        handle: product.handle,
        thumbnail: product.thumbnail,
        subtitle: product.subtitle,
        description: product.description,
        images: !product.thumbnail && firstImage ? [{ url: firstImage.url }] : [],
        metadata: averageRating == null ? null : { averageRating },
        variants: (product.variants ?? []).map((variant) => ({
            id: variant.id,
            title: variant.title,
            manage_inventory: variant.manage_inventory,
            allow_backorder: variant.allow_backorder,
            inventory_quantity: variant.inventory_quantity,
            calculated_price: toCardPrice(variant.calculated_price)
        }))
    }
}
