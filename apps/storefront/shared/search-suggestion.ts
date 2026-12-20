import type { ProductView } from "~~/shared/product-view"

// What a search suggestion (the header search's typeahead) shows, worked out from a Medusa product by
// toSearchSuggestion, so suggestions carry no more than a title, link, image and one line under the title.

export type SearchSuggestionSource = {
    id: string
    title?: string | null
    handle?: string | null
    thumbnail: string | null
    subtitle?: string | null
    images?: { url: string }[] | null
    collection?: { title?: string | null } | null
    type?: { value?: string | null } | null
}

export type SearchSuggestion = {
    id: string
    title: string
    handle: string | null
    // The thumbnail, else the first image.
    image: string | null
    // The collection, else the type, else the subtitle.
    meta: string | null
}

// The Medusa store API fields a suggestion needs.
export const SEARCH_SUGGESTION_FIELDS = "id,title,handle,thumbnail,subtitle,images.url,collection.title,type.value"

export function toSearchSuggestion(product: SearchSuggestionSource): SearchSuggestion {
    return {
        id: product.id,
        title: product.title ?? "",
        handle: product.handle || null,
        image: product.thumbnail || product.images?.[0]?.url || null,
        meta: product.collection?.title || product.type?.value || product.subtitle || null
    }
}

export const SEARCH_SUGGESTION_VIEW: ProductView<SearchSuggestion> = { fields: SEARCH_SUGGESTION_FIELDS, toItem: toSearchSuggestion }
