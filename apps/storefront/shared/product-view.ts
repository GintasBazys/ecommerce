import type { ProductDTO } from "@medusajs/types"

// A small product model the server sends in place of whole Medusa products (product cards, search
// suggestions): the store API fields it needs, and how to build it from a product loaded with them.
export type ProductView<Item> = {
    fields: string
    toItem: (product: ProductDTO) => Item
}
