import type { Ref } from "vue"
import type { CategoryProductsResponse } from "~/types/category-listing"

import { useSiteIdentity, type SchemaNode, createBreadcrumbSchema, useStructuredData } from "~/composables/shared/useStructuredData"
import { listingPagePath } from "~/utils/categoryListing"
import { PRODUCT_URL_HANDLE } from "~/utils/consts"
import { createLocalizedAlternateLinks, localizePath, type HeadLink } from "~/utils/locale"

type UseCategoryPageSeoOptions = {
    pageHeading: Readonly<Ref<string>>
    basePageDescription: Readonly<Ref<string>>
    categoryPath: Readonly<Ref<string>>
    hasFacetedQuery: Readonly<Ref<boolean>>
    currentPage: Readonly<Ref<number>>
    totalPages: Readonly<Ref<number>>
    totalCount: Readonly<Ref<number>>
    products: Readonly<Ref<CategoryProductsResponse["products"]>>
    offset: Readonly<Ref<number>>
}

export function useCategoryPageSeo({
    pageHeading,
    basePageDescription,
    categoryPath,
    hasFacetedQuery,
    currentPage,
    totalPages,
    totalCount,
    products,
    offset
}: UseCategoryPageSeoOptions) {
    const { absoluteUrl } = useSiteIdentity()
    const { currentLocale } = storeToRefs(useLocaleStore())

    // Filtered and re-sorted views point search engines at the plain listing; each page is its own canonical URL.
    const canonicalPath = computed<string>(() => (hasFacetedQuery.value ? categoryPath.value : listingPagePath(categoryPath.value, currentPage.value)))
    const metaTitle = computed<string>(() => {
        if (currentPage.value <= 1) {
            return `${pageHeading.value} | Medusa Commerce`
        }

        return `${pageHeading.value} - Page ${currentPage.value} | Medusa Commerce`
    })
    const metaDescription = computed<string>(() => {
        const baseDescription = basePageDescription.value || `Browse products in ${pageHeading.value}.`

        if (currentPage.value <= 1) {
            return baseDescription
        }

        return `${baseDescription} Page ${currentPage.value} of ${totalPages.value}.`
    })
    const collectionSchema = computed<SchemaNode | null>(() => {
        if (!pageHeading.value) {
            return null
        }

        return {
            "@type": "CollectionPage",
            "@id": `${absoluteUrl(canonicalPath.value)}#collection`,
            name: pageHeading.value,
            description: metaDescription.value || undefined,
            url: absoluteUrl(canonicalPath.value),
            mainEntity: products.value.length
                ? {
                      "@type": "ItemList",
                      numberOfItems: totalCount.value,
                      itemListElement: products.value.map((product, index) => ({
                          "@type": "ListItem",
                          position: offset.value + index + 1,
                          url: absoluteUrl(
                              product.handle ? localizePath(`${PRODUCT_URL_HANDLE}/${product.handle}`, currentLocale.value) : categoryPath.value
                          ),
                          name: product.title
                      }))
                  }
                : undefined
        }
    })

    const breadcrumbSchema = computed<SchemaNode>(() =>
        createBreadcrumbSchema(
            [
                { name: "Home", path: localizePath("/", currentLocale.value) },
                { name: pageHeading.value, path: categoryPath.value }
            ],
            absoluteUrl
        )
    )

    useHead(() => {
        const links: HeadLink[] = [
            { rel: "canonical", href: absoluteUrl(canonicalPath.value) },
            ...createLocalizedAlternateLinks(canonicalPath.value, absoluteUrl)
        ]

        if (!hasFacetedQuery.value && totalPages.value > 1) {
            if (currentPage.value > 1) {
                links.push({ rel: "prev", href: absoluteUrl(listingPagePath(categoryPath.value, currentPage.value - 1)) })
            }

            if (currentPage.value < totalPages.value) {
                links.push({ rel: "next", href: absoluteUrl(listingPagePath(categoryPath.value, currentPage.value + 1)) })
            }
        }

        return {
            title: metaTitle.value,
            link: links,
            meta: [
                { name: "description", content: metaDescription.value },
                { name: "robots", content: hasFacetedQuery.value ? "noindex,follow" : "index,follow" }
            ]
        }
    })

    useStructuredData(() => [collectionSchema.value, breadcrumbSchema.value], "category-structured-data")
}
