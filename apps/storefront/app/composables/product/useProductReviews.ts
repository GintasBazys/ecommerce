
import type { Review, ReviewApiResponse } from "@/types/interfaces"
import type { ProductDTO } from "@medusajs/types"
import type { ComputedRef } from "vue"
import type { PostHogTracker } from "~/composables/analytics/usePostHog"

import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"

export function useProductReviews(options: {
    product: ComputedRef<ProductDTO | null>
    productMetadata: ComputedRef<Record<string, unknown>>
    posthog?: PostHogTracker | null
    onSubmitted?: () => void
}) {
    const submitError = ref<string | null>(null)
    const { t } = useNuxtApp().$i18n
    const { apiErrorMessage } = useApiErrorMessage()
    const productId = computed<string>(() => options.product.value?.id ?? "")

    // Loaded with the page (server-rendered and hydrated), so the rating and count are right on first paint
    // instead of switching from the product's cached metadata. A new product id is a new key and reloads.
    const { data: reviewsData, status: reviewsStatus, refresh: refreshReviews } = useAsyncData<ReviewApiResponse | null>(
        () => `product-reviews:${productId.value}`,
        () =>
            productId.value
                ? $fetch<ReviewApiResponse>("/api/reviews/list-reviews", { query: { product_id: productId.value, limit: 10, offset: 0 } })
                : Promise.resolve(null),
        { default: () => null }
    )
    const reviews = computed<Review[]>(() => reviewsData.value?.reviews || [])

    // The API's average covers every review; the loaded page is the fallback.
    const reviewAverage = computed<number>(() => {
        const apiAverage = Number(reviewsData.value?.average_rating)

        if (apiAverage > 0) {
            return Number(apiAverage.toFixed(1))
        }

        if (!reviews.value.length) {
            return 0
        }

        const total = reviews.value.reduce((sum, review) => sum + Number(review.rating || 0), 0)
        return Number((total / reviews.value.length).toFixed(1))
    })

    const metadataAverageRating = computed<number | null>(() => {
        const rating = Number(options.productMetadata.value.averageRating)

        return rating > 0 ? Number(rating.toFixed(1)) : null
    })

    const metadataReviewCount = computed<number | null>(() => {
        const value = Number(options.productMetadata.value.reviewCount || options.productMetadata.value.reviewsCount || options.productMetadata.value.review_count || 0)

        return value > 0 ? value : null
    })

    // Until this product's reviews arrive (after client-side navigation) nothing is shown rather than a number
    // that is about to change. The product's cached metadata only stands in when the reviews failed to load.
    const reviewsFailed = computed<boolean>(() => reviewsStatus.value === "error")
    const reviewsLoading = computed<boolean>(() => Boolean(productId.value) && !reviewsData.value && !reviewsFailed.value)
    const displayedReviewAverage = computed<number | null>(() => {
        if (reviewsFailed.value) {
            return metadataAverageRating.value
        }

        return reviewAverage.value > 0 ? reviewAverage.value : null
    })
    const displayedReviewCount = computed<number>(() =>
        reviewsFailed.value ? (metadataReviewCount.value ?? 0) : (reviewsData.value?.count ?? reviews.value.length)
    )

    async function submitReview(review: {
        title: string
        content: string
        rating: number
        firstName: string
        lastName: string
        productId: string
    }): Promise<boolean> {
        submitError.value = null

        try {
            await $fetch<ReviewApiResponse>("/api/reviews/add-review", {
                method: "POST",
                body: {
                    title: review.title,
                    content: review.content,
                    rating: review.rating,
                    first_name: review.firstName,
                    last_name: review.lastName,
                    product_id: review.productId
                }
            })

            if (options.product.value?.id === review.productId) {
                await refreshReviews()
            }
            options.posthog?.capture("product_review_submitted", {
                product_id: review.productId,
                rating: review.rating
            })
            if (options.product.value?.id === review.productId) {
                options.onSubmitted?.()
            }
            return true
        } catch (error) {
            console.error("Review submit error", error)
            if (options.product.value?.id === review.productId) {
                submitError.value = apiErrorMessage(error, t("reviews.form.failed"))
            }
            return false
        }
    }

    watch(productId, () => {
        submitError.value = null
    })

    return {
        reviews,
        reviewsLoading,
        reviewAverage,
        displayedReviewAverage,
        displayedReviewCount,
        submitReview,
        submitError
    }
}
