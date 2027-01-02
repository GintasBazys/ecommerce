import type { Review } from "@/types/interfaces"
import type { ProductDTO, ProductVariantDTO } from "@medusajs/types"
import type { ComputedRef } from "vue"
import type { ProductLoadState } from "~/composables/product/useProductPageData"
import type { ProductCategorySummary, ProductGalleryImage } from "~/types/product"

import { createBreadcrumbSchema, normalizeSchemaDate, type SchemaNode, useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"
import { DEFAULT_CURENCY } from "~/utils/consts"
import { shownAmount } from "~~/shared/variant-price"

export function useProductPageSchema(options: {
    product: ComputedRef<ProductDTO | null>
    loadState: ComputedRef<ProductLoadState>
    productTitle: ComputedRef<string>
    productDescription: ComputedRef<string>
    productPath: ComputedRef<string>
    productUrl: ComputedRef<string>
    productImages: ComputedRef<ProductGalleryImage[]>
    selectedVariant: ComputedRef<ProductVariantDTO | null>
    primaryCategory: ComputedRef<ProductCategorySummary | null>
    reviews: ComputedRef<Review[]>
    displayedReviewAverage: ComputedRef<number | null>
    displayedReviewCount: ComputedRef<number>
    inStock: ComputedRef<boolean>
}) {
    const { siteName, organizationId, absoluteUrl, pageUrl } = useSiteIdentity()
    const { t } = useNuxtApp().$i18n

    // A product that does not exist gets its title, status and noindex from NotFoundPageContent. One that could not be
    // loaded stays indexable: the page answers 503 (useProductPageData), so crawlers come back for it.
    useHead(() => {
        if (!options.product.value) {
            return { title: options.loadState.value === "error" ? t("product.loadErrorTitle") : options.productTitle.value }
        }

        const image = options.productImages.value[0]?.src

        return {
            title: options.productTitle.value,
            link: [{ rel: "canonical", href: options.productUrl.value }],
            meta: [
                { name: "description", content: options.productDescription.value },
                { property: "og:title", content: options.productTitle.value },
                { property: "og:description", content: options.productDescription.value },
                { property: "og:type", content: "product" },
                { property: "og:url", content: options.productUrl.value },
                ...(image ? [{ property: "og:image", content: absoluteUrl(image) }] : [])
            ]
        }
    })

    const schemaReviews = computed<SchemaNode[]>(() =>
        options.reviews.value.map((review) => ({
            "@type": "Review",
            author: {
                "@type": "Person",
                name: `${review.first_name} ${review.last_name}`.trim()
            },
            datePublished: normalizeSchemaDate(review.created_at),
            reviewBody: review.content,
            name: review.title,
            reviewRating: {
                "@type": "Rating",
                ratingValue: review.rating,
                bestRating: 5,
                worstRating: 1
            }
        }))
    )

    const schemaImages = computed<string[]>(() => options.productImages.value.map((image) => absoluteUrl(image.src)))
    // The price the page shows, tax included, in whole cents.
    const schemaPrice = computed<number | null>(() => {
        const amount = shownAmount(options.selectedVariant.value?.calculated_price)

        return amount === null ? null : Number(amount.toFixed(2))
    })
    const schemaCurrency = computed<string>(() => options.selectedVariant.value?.calculated_price?.currency_code?.toUpperCase() || DEFAULT_CURENCY)

    const productSchema = computed<SchemaNode | null>(() => {
        if (!options.product.value) {
            return null
        }

        const schema: SchemaNode = {
            "@type": "Product",
            "@id": `${options.productUrl.value}#product`,
            name: options.productTitle.value,
            description: options.productDescription.value,
            url: options.productUrl.value,
            image: schemaImages.value.length ? schemaImages.value : undefined,
            sku: options.selectedVariant.value?.sku || options.selectedVariant.value?.id,
            category: options.primaryCategory.value?.name || undefined,
            brand: {
                "@type": "Brand",
                name: siteName.value
            },
            // The rating and count the page shows, over every review, not only the loaded ones.
            aggregateRating:
                options.displayedReviewAverage.value && options.displayedReviewCount.value
                    ? {
                          "@type": "AggregateRating",
                          ratingValue: options.displayedReviewAverage.value,
                          reviewCount: options.displayedReviewCount.value,
                          bestRating: 5,
                          worstRating: 1
                      }
                    : undefined,
            review: schemaReviews.value.length ? schemaReviews.value : undefined
        }

        if (schemaPrice.value != null) {
            schema.offers = {
                "@type": "Offer",
                url: options.productUrl.value,
                priceCurrency: schemaCurrency.value,
                price: schemaPrice.value,
                availability: options.inStock.value ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
                itemCondition: "https://schema.org/NewCondition",
                seller: {
                    "@id": organizationId.value
                }
            }
        }

        return schema
    })

    const breadcrumbSchema = computed<SchemaNode | null>(() => {
        if (!options.product.value) {
            return null
        }

        return createBreadcrumbSchema(
            [
                { name: t("nav.home"), path: "/" },
                { name: options.productTitle.value, path: options.productPath.value }
            ],
            pageUrl
        )
    })

    useStructuredData(() => [productSchema.value, breadcrumbSchema.value], "product-structured-data")
}
