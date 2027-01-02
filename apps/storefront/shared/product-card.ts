import type { ProductView } from "~~/shared/product-view"
import type { VariantAvailability } from "~~/shared/variant-availability"
import type { VariantPrice } from "~~/shared/variant-price"

import { toPlainText } from "~~/shared/plainText"
import { VARIANT_AVAILABILITY_FIELDS } from "~~/shared/variant-availability"

// What a product card (app/components/Product/ProductCard.vue) shows, worked out once from a Medusa product by
// toProductCard. Every route that feeds cards sends this instead of whole products, which carry every image,
// category, collection, variant column, an HTML description and a large price object.

const SUMMARY_LENGTH = 200

// The Medusa product fields toProductCard reads. A whole ProductDTO fits too (the product page's wishlist button);
// a card does not (it has no `thumbnail`), so a card cannot be run through toProductCard again by mistake.
export type ProductCardSource = {
    id: string
    title?: string | null
    handle?: string | null
    thumbnail: string | null
    subtitle?: string | null
    description?: string | null
    images?: { url: string }[] | null
    metadata?: Record<string, unknown> | null
    variants?: (VariantAvailability & { id: string; title?: string | null; calculated_price?: VariantPrice | null })[] | null
}

export type ProductCardVariant = VariantAvailability & {
    id: string
    title: string | null
    calculated_price: VariantPrice | null
}

export type ProductCardProduct = {
    id: string
    title: string
    handle: string | null
    // The thumbnail, else the first image.
    image: string | null
    // Plain text from the description, else the subtitle, for the two lines under the title.
    summary: string
    // The average review rating, when the product has reviews.
    rating: number | null
    variants: ProductCardVariant[]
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
    VARIANT_AVAILABILITY_FIELDS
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
        original_amount_with_tax: price.original_amount_with_tax,
        currency_code: price.currency_code,
        is_calculated_price_tax_inclusive: price.is_calculated_price_tax_inclusive,
        is_original_price_tax_inclusive: price.is_original_price_tax_inclusive,
        calculated_price: { price_list_type: price.calculated_price?.price_list_type ?? null }
    }
}

export function toProductCard(product: ProductCardSource): ProductCardProduct {
    const rating = Number(product.metadata?.averageRating)

    return {
        id: product.id,
        title: product.title ?? "",
        handle: product.handle || null,
        image: product.thumbnail || product.images?.[0]?.url || null,
        summary: (toPlainText(product.description) || toPlainText(product.subtitle)).slice(0, SUMMARY_LENGTH),
        rating: rating > 0 ? rating : null,
        variants: (product.variants ?? []).map((variant) => ({
            id: variant.id,
            title: variant.title ?? null,
            manage_inventory: variant.manage_inventory,
            allow_backorder: variant.allow_backorder,
            inventory_quantity: variant.inventory_quantity,
            calculated_price: toCardPrice(variant.calculated_price)
        }))
    }
}

export const PRODUCT_CARD_VIEW: ProductView<ProductCardProduct> = { fields: PRODUCT_CARD_FIELDS, toItem: toProductCard }
