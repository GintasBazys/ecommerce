import type { Ref } from "vue"
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { CategoryProductsResponse } from "~/types/category-listing"

import { useSiteIdentity, type SchemaNode, createBreadcrumbSchema, useStructuredData } from "~/composables/shared/useStructuredData"
import { listingPagePath } from "~/utils/categoryListing"
import { productPagePath } from "~/utils/consts"

// unhead types each rel separately, so the canonical and pagination links are a union rather than one shape.
type HeadLink = { rel: "canonical"; href: string } | { rel: "prev"; href: string } | { rel: "next"; href: string }

type UseCategoryPageSeoOptions = {
    // The visible breadcrumb, ending with this page (useCategoryPageData).
    breadcrumbItems: Readonly<Ref<BreadcrumbItem[]>>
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
    breadcrumbItems,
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
    const { pageUrl } = useSiteIdentity()
    const { t } = useNuxtApp().$i18n

    // Filtered and re-sorted views point search engines at the plain listing; each page is its own canonical URL.
    const canonicalPath = computed<string>(() => (hasFacetedQuery.value ? categoryPath.value : listingPagePath(categoryPath.value, currentPage.value)))
    const metaTitle = computed<string>(() => {
        if (currentPage.value <= 1) {
            return pageHeading.value
        }

        return t("seo.pagedTitle", { title: pageHeading.value, page: currentPage.value })
    })
    const metaDescription = computed<string>(() => {
        const baseDescription = basePageDescription.value || t("listing.categoryDescription", { name: pageHeading.value })

        if (currentPage.value <= 1) {
            return baseDescription
        }

        return t("seo.pagedDescription", { description: baseDescription, page: currentPage.value, total: totalPages.value })
    })
    const collectionSchema = computed<SchemaNode | null>(() => {
        if (!pageHeading.value) {
            return null
        }

        return {
            "@type": "CollectionPage",
            "@id": `${pageUrl(canonicalPath.value)}#collection`,
            name: pageHeading.value,
            description: metaDescription.value || undefined,
            url: pageUrl(canonicalPath.value),
            mainEntity: products.value.length
                ? {
                      "@type": "ItemList",
                      numberOfItems: totalCount.value,
                      itemListElement: products.value.map((product, index) => ({
                          "@type": "ListItem",
                          position: offset.value + index + 1,
                          url: pageUrl(
                              product.handle ? productPagePath(product.handle) : categoryPath.value
                          ),
                          name: product.title
                      }))
                  }
                : undefined
        }
    })

    const breadcrumbSchema = computed<SchemaNode>(() =>
        createBreadcrumbSchema(
            breadcrumbItems.value.map((item) => ({ name: item.label, path: item.to ?? categoryPath.value })),
            pageUrl
        )
    )

    useHead(() => {
        const links: HeadLink[] = [{ rel: "canonical", href: pageUrl(canonicalPath.value) }]

        if (!hasFacetedQuery.value && totalPages.value > 1) {
            if (currentPage.value > 1) {
                links.push({ rel: "prev", href: pageUrl(listingPagePath(categoryPath.value, currentPage.value - 1)) })
            }

            if (currentPage.value < totalPages.value) {
                links.push({ rel: "next", href: pageUrl(listingPagePath(categoryPath.value, currentPage.value + 1)) })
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
