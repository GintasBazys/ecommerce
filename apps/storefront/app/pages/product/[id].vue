<script setup lang="ts">
import type { ProductVariantDTO } from "@medusajs/types"
import type { BreadcrumbItem } from "~/types/breadcrumbs"

import ProductCarousel from "~/components/Product/ProductCarousel.vue"
import ProductPageBuyBox from "~/components/Product/ProductPageBuyBox.vue"
import ProductPageDetails from "~/components/Product/ProductPageDetails.vue"
import ProductPageGallery from "~/components/Product/ProductPageGallery.vue"
import ProductPageReviews from "~/components/Product/ProductPageReviews.vue"
import ProductPageStatus from "~/components/Product/ProductPageStatus.vue"
import ProductReview from "~/components/Product/ProductReview.vue"
import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseModal from "~/components/Shared/BaseModal.vue"
import NotFoundPageContent from "~/components/Shared/NotFoundPageContent.vue"
import { usePostHog } from "~/composables/analytics/usePostHog"
import { useAddToCart } from "~/composables/cart/useAddToCart"
import { useProductGallery } from "~/composables/product/useProductGallery"
import { useProductPageData } from "~/composables/product/useProductPageData"
import { useProductPageSchema } from "~/composables/product/useProductPageSchema"
import { useProductPrice } from "~/composables/product/useProductPrice"
import { useProductReviews } from "~/composables/product/useProductReviews"
import { useRecentlyViewedProducts } from "~/composables/product/useRecentlyViewedProducts"
import { useSiteIdentity } from "~/composables/shared/useStructuredData"
import { ALL_PRODUCTS_URL_HANDLE, CATEGORY_HANDLE } from "~/utils/consts"
import { getCanonicalRouteParam } from "~/utils/locale"
import { findVariantForOptionValue, getProductOptionGroups, getProductOptions, type ProductOptionGroup, type ProductOption } from "~/utils/productOptions"
import { toPlainText } from "~~/shared/plainText"
import { isVariantAvailable } from "~~/shared/variant-availability"

const route = useRoute()
const router = useRouter()
const { siteName, organizationId, absoluteUrl } = useSiteIdentity()
const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())
const { customer } = storeToRefs(useCustomerStore())
const { localizedPath } = useLocalizedPath()

const handle = computed<string>(() => getCanonicalRouteParam(route.params.id))
const routePath = computed<string>(() => route.path)

const {
    product,
    productPending,
    productError,
    productNotFound,
    refreshProduct,
    productTitle,
    productSubtitle,
    productDescription,
    productVariants,
    productMetadata,
    primaryCategory,
    productPath,
    productUrl,
    relatedProducts,
    relatedPending,
    relatedError
} = await useProductPageData({
    handle,
    routePath,
    regionStoreId,
    selectedCountryCode,
    regionStatus,
    absoluteUrl
})

const { recentlyViewedProducts, recentlyViewedPending } = useRecentlyViewedProducts({
    product,
    regionStoreId,
    selectedCountryCode
})

const selectedVariantId = ref<string | null>(null)
const quantity = ref<number>(1)
const showReviewForm = ref<boolean>(false)
// The mobile buy bar appears once the buy box has scrolled above the viewport.
const showStickyPurchase = ref<boolean>(false)
const buyBoxRef = useTemplateRef<HTMLElement>("buyBoxRef")
const productReviewTitleId = "product-review-dialog-title"
let primaryInfoObserver: IntersectionObserver | null = null

watch([() => product.value?.id, () => route.query.variant], ([, variant]) => {
    selectedVariantId.value = typeof variant === "string" ? variant : null
}, { immediate: true })

const selectedVariant = computed<ProductVariantDTO | null>(
    () => productVariants.value.find((variant) => variant.id === selectedVariantId.value) ?? productVariants.value[0] ?? null
)

const productOptions = computed<ProductOption[]>(() => getProductOptions(product.value, productVariants.value))
const optionGroups = computed<ProductOptionGroup[]>(() => getProductOptionGroups(productOptions.value, productVariants.value, selectedVariant.value))

// The chosen variant goes in the URL, so a shared link opens the same option.
function selectOption(optionId: string, value: string): void {
    const variant = findVariantForOptionValue(productOptions.value, productVariants.value, selectedVariant.value, optionId, value)

    if (variant) {
        selectedVariantId.value = variant.id
        void router.replace({ query: { ...route.query, variant: variant.id } })
    }
}

const categoryLink = computed<{ name: string; to: string } | null>(() =>
    primaryCategory.value?.name && primaryCategory.value.handle
        ? { name: primaryCategory.value.name, to: localizedPath(`${CATEGORY_HANDLE}/${primaryCategory.value.handle}`) }
        : null
)
const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: "Home", to: localizedPath("/") },
    ...(categoryLink.value ? [{ label: categoryLink.value.name, to: categoryLink.value.to }] : []),
    { label: productTitle.value }
])
const productSummary = computed<string>(() => toPlainText(product.value?.description))
const relatedLink = computed<string>(() => categoryLink.value?.to ?? localizedPath(ALL_PRODUCTS_URL_HANDLE))
const { activeImageIndex, productImages, selectImage, resetGallery } = useProductGallery(product)

watch(() => product.value?.id, resetGallery)

const { displayPrice, originalPrice, taxLabel, isOnSale, discountPercent } = useProductPrice(selectedVariant)

const maxStock = computed<number>(() => selectedVariant.value?.manage_inventory === false || selectedVariant.value?.allow_backorder ? 99 : selectedVariant.value?.inventory_quantity ?? 0)
const inStock = computed<boolean>(() => isVariantAvailable(selectedVariant.value))
const { reviews, reviewsLoading, reviewAverage, displayedReviewAverage, displayedReviewCount, submitReview, submitError } = useProductReviews({
    product,
    productMetadata,
    posthog: usePostHog(),
    onSubmitted: () => {
        showReviewForm.value = false
    }
})

const { adding, errorMessage: addToCartError, addToCart: addSelectedVariantToCart } = useAddToCart({
    product,
    source: "product_page"
})

useProductPageSchema({
    product,
    productTitle,
    productDescription,
    productPath,
    productUrl,
    productImages,
    selectedVariant,
    primaryCategory,
    reviews,
    reviewAverage,
    displayedReviewAverage,
    displayedReviewCount,
    inStock,
    siteName,
    organizationId,
    absoluteUrl
})

watch(selectedVariant, () => {
    quantity.value = 1
})

function addToCart(): Promise<void> {
    return addSelectedVariantToCart(selectedVariant.value, quantity.value)
}

onMounted(() => {
    if (!buyBoxRef.value || typeof IntersectionObserver === "undefined") {
        return
    }

    primaryInfoObserver = new IntersectionObserver(([entry]) => {
        showStickyPurchase.value = Boolean(entry && !entry.isIntersecting && entry.boundingClientRect.top < 0)
    })

    primaryInfoObserver.observe(buyBoxRef.value)
})

onUnmounted(() => {
    primaryInfoObserver?.disconnect()
    primaryInfoObserver = null
})

</script>

<template>
    <ProductPageStatus v-if="productPending" status="loading" />

    <ProductPageStatus v-else-if="productError" status="error" @retry="refreshProduct" />

    <NotFoundPageContent v-else-if="productNotFound" :requested-path="route.path" />

    <div v-else-if="product" class="bg-slate-50 pb-24 md:pb-8">
        <div class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <AppBreadcrumbs :items="breadcrumbItems" class="mb-5" />

            <div class="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
                <ProductPageGallery
                    :product-title="productTitle"
                    :product-images="productImages"
                    :active-image-index="activeImageIndex"
                    :discount-percent="discountPercent"
                    @select-image="selectImage"
                />

                <div ref="buyBoxRef">
                    <ProductPageBuyBox
                        v-model:quantity="quantity"
                        :product="product"
                        :title="productTitle"
                        :subtitle="productSubtitle"
                        :summary="productSummary"
                        :category="categoryLink"
                        :rating="displayedReviewAverage"
                        :review-count="displayedReviewCount"
                        :rating-loading="reviewsLoading"
                        :display-price="displayPrice"
                        :original-price="originalPrice"
                        :discount-percent="discountPercent"
                        :is-on-sale="isOnSale"
                        :tax-label="taxLabel"
                        :option-groups="optionGroups"
                        :selected-variant="selectedVariant"
                        :in-stock="inStock"
                        :max-stock="maxStock"
                        :adding="adding"
                        :error-message="addToCartError"
                        :customer-email="customer?.email"
                        @select-option="selectOption"
                        @add-to-cart="addToCart"
                    />
                </div>
            </div>

            <div class="mt-10 grid gap-6">
                <ProductPageDetails :product="product" :selected-variant="selectedVariant" />

                <ProductPageReviews
                    :loading="reviewsLoading"
                    :reviews="reviews"
                    :average-rating="displayedReviewAverage"
                    :review-count="displayedReviewCount"
                    :can-write="Boolean(customer)"
                    @open-review="showReviewForm = true"
                />
            </div>
        </div>

        <ProductCarousel
            v-if="!relatedError"
            title="You may also like"
            :products="relatedProducts"
            :loading="relatedPending"
            :link-to="relatedLink"
            link-label="View all"
        />
        <ProductCarousel title="Recently viewed" :products="recentlyViewedProducts" :loading="recentlyViewedPending" />

        <div
            v-if="showStickyPurchase"
            class="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] shadow-[0_-4px_16px_rgba(15,23,42,0.08)] md:hidden"
        >
            <div class="flex items-center gap-3">
                <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-semibold text-slate-950">{{ productTitle }}</p>
                    <p class="truncate text-sm text-slate-600">
                        <span :class="isOnSale ? 'font-semibold text-rose-700' : ''">{{ displayPrice }}</span>
                        <template v-if="selectedVariant?.title && productVariants.length > 1"> · {{ selectedVariant.title }}</template>
                    </p>
                </div>
                <BaseButton type="button" variant="accent" class="h-12 shrink-0 px-5 text-sm" :disabled="!selectedVariant || !inStock || adding" @click="addToCart">
                    {{ adding ? "Adding..." : inStock ? "Add to cart" : "Out of stock" }}
                </BaseButton>
            </div>
        </div>

        <BaseModal
            v-if="customer"
            v-model="showReviewForm"
            :title-id="productReviewTitleId"
            close-label="Close review form"
            mobile-mode="sheet"
            size="md"
            content-class="px-5 pt-5 pb-5 sm:px-7 sm:pt-7 sm:pb-7"
        >
            <p v-if="submitError" class="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-700" role="alert">
                {{ submitError }}
            </p>
            <ProductReview
                :title="''"
                :content="''"
                :rating="0"
                :first-name="customer?.first_name || ''"
                :last-name="customer?.last_name || ''"
                :product-id="product.id"
                :title-id="productReviewTitleId"
                @close="showReviewForm = false"
                @submit="submitReview"
            />
        </BaseModal>
    </div>
</template>
