<script setup lang="ts">
import type { ProductDTO, ProductVariantDTO } from "@medusajs/types"

import BaseButton from "~/components/Shared/BaseButton.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { useAddToCart } from "~/composables/cart/useAddToCart"
import { useProductPrice } from "~/composables/product/useProductPrice"
import { useSnackbar } from "~/composables/shared/useSnackbar"
import { PRODUCT_URL_HANDLE } from "~/utils/consts"
import { isVariantAvailable } from "~~/shared/variant-availability"

const FALLBACK_IMAGE = "/images/about/about-premium.jpg"

const { product, compact = false } = defineProps<{
    product: ProductDTO
    compact?: boolean
}>()

const wishlistStore = useWishlistStore()
const customerStore = useCustomerStore()
const { showSnackbar } = useSnackbar()
const { localizedPath } = useLocalizedPath()
const { adding, errorMessage, addToCart: addSelectedVariantToCart } = useAddToCart({
    product: () => product,
    source: "product_card"
})

const selectedVariant = computed<ProductVariantDTO | null>(() => {
    const variants = product.variants ?? []
    return variants.find((variant) => isVariantAvailable(variant) && variant.calculated_price?.calculated_amount != null) ?? variants[0] ?? null
})

const productHref = computed<string>(() => (product.handle ? localizedPath(`${PRODUCT_URL_HANDLE}/${product.handle}`) : "#"))

const productImage = computed<string>(() => product.thumbnail || product.images?.[0]?.url || FALLBACK_IMAGE)

const { displayPrice, originalPrice, taxLabel } = useProductPrice(selectedVariant)

const isOnSale = computed<boolean>(
    () =>
        selectedVariant.value?.calculated_price?.calculated_price?.price_list_type === "sale" &&
        Boolean(selectedVariant.value?.calculated_price?.original_amount)
)

// Whole-percent saving shown on the image badge, rounded down so it never overstates the discount (e.g. −100%).
const discountPercent = computed<number | null>(() => {
    if (!isOnSale.value) {
        return null
    }

    const current = Number(selectedVariant.value?.calculated_price?.calculated_amount)
    const original = Number(selectedVariant.value?.calculated_price?.original_amount)

    if (!(original > 0) || !(current >= 0) || current >= original) {
        return null
    }

    const percent = Math.floor(((original - current) / original) * 100)
    return percent >= 1 ? percent : null
})

const averageRating = computed<number | null>(() => {
    const rating = Number(product?.metadata?.averageRating)
    return rating > 0 ? rating : null
})

const roundedRating = computed<number>(() => (averageRating.value ? Math.round(averageRating.value) : 0))

const variantLabel = computed<string>(() => selectedVariant.value?.title || "Selected option")

const isSelectedVariantAvailable = computed<boolean>(() => isVariantAvailable(selectedVariant.value))

const hasSelectedVariantPrice = computed<boolean>(() => selectedVariant.value?.calculated_price?.calculated_amount != null)

const canAddSelectedVariantToCart = computed<boolean>(() => isSelectedVariantAvailable.value && hasSelectedVariantPrice.value)

const isWishlistSaved = computed<boolean>(() => wishlistStore.isProductSaved(product.id))

const isWishlistLoading = computed<boolean>(() => wishlistStore.isProductMutating(product.id))

const wishlistLabel = computed<string>(() => (isWishlistSaved.value ? "Remove from wishlist" : "Add to wishlist"))

const stockLabel = computed<string>(() => (canAddSelectedVariantToCart.value ? "Available to order" : "Currently unavailable"))

const ratingLabel = computed<string>(() => (averageRating.value ? `Rated ${averageRating.value.toFixed(1)} out of 5` : ""))

const priceLabel = computed<string>(() => {
    if (!displayPrice.value) {
        return "Price unavailable"
    }

    if (isOnSale.value && originalPrice.value) {
        return `Sale price ${displayPrice.value}, original price ${originalPrice.value}`
    }

    return `Price ${displayPrice.value}`
})

async function addToCart(): Promise<void> {
    if (!selectedVariant.value || !canAddSelectedVariantToCart.value || adding.value) {
        return
    }

    await addSelectedVariantToCart(selectedVariant.value)
}

async function toggleWishlist(): Promise<void> {
    if (!product.id || isWishlistLoading.value) {
        return
    }

    if (!customerStore.isAuthenticated) {
        showSnackbar("Sign in to save products to your wishlist.", "info")
        return
    }

    try {
        const result = await wishlistStore.toggleProduct(product)

        if (result === "added") {
            showSnackbar("Added to wishlist", "success")
        } else if (result === "removed") {
            showSnackbar("Removed from wishlist", "success")
        } else if (result === "noop") {
            showSnackbar("Could not update this product. Please try again.", "error")
        }
    } catch (error) {
        console.error("Product card wishlist toggle failed", error)
        showSnackbar("Could not update your wishlist. Please try again.", "error")
    }
}
</script>

<template>
    <article
        class="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-slate-300 hover:shadow-card focus-within:border-amber-300"
    >
        <div class="relative aspect-square overflow-hidden bg-slate-50">
            <NuxtLink :to="productHref" class="block h-full focus-visible:outline-hidden" tabindex="-1" aria-hidden="true">
                <NuxtImage
                    :src="productImage"
                    :alt="product.title || 'Product image'"
                    format="webp"
                    :width="480"
                    :height="480"
                    :sizes="compact ? 'xs:50vw sm:33vw md:25vw lg:20vw xl:220px' : 'xs:45vw sm:33vw lg:20vw xl:240px'"
                    loading="lazy"
                    decoding="async"
                    class="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                />
            </NuxtLink>

            <span
                v-if="discountPercent"
                class="absolute top-2 left-2 inline-flex items-center rounded-lg bg-rose-600 px-2 py-1 text-sm leading-none font-bold text-white"
            >
                −{{ discountPercent }}%
            </span>
            <span
                v-else-if="isOnSale"
                class="absolute top-2 left-2 inline-flex items-center rounded-lg bg-rose-600 px-2 py-1 text-xs leading-none font-bold text-white uppercase"
            >
                Sale
            </span>

            <BaseButton
                type="button"
                class="absolute top-2 right-2 inline-flex min-h-10 min-w-10 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-sm transition hover:text-rose-600 focus-visible:ring-2 focus-visible:ring-rose-200 focus-visible:outline-hidden disabled:cursor-wait disabled:opacity-75"
                :class="isWishlistSaved ? 'text-rose-600' : ''"
                :aria-label="wishlistLabel"
                :aria-pressed="isWishlistSaved"
                :disabled="isWishlistLoading"
                @click="toggleWishlist"
            >
                <span v-if="isWishlistLoading" class="inline-flex h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-rose-500"></span>
                <svg v-else viewBox="0 0 24 24" class="h-5 w-5" :fill="isWishlistSaved ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path
                        d="M12 20.2S4.5 15.7 4.5 9.4A4.4 4.4 0 0 1 12 6.2a4.4 4.4 0 0 1 7.5 3.2c0 6.3-7.5 10.8-7.5 10.8Z"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            </BaseButton>
        </div>

        <div class="flex flex-1 flex-col gap-2 p-3">
            <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5" :aria-label="priceLabel">
                <span class="text-xl leading-tight font-bold" :class="isOnSale ? 'text-rose-600' : 'text-slate-950'" aria-hidden="true">{{ displayPrice }}</span>
                <del v-if="isOnSale && originalPrice" class="text-sm text-slate-500" aria-hidden="true">{{ originalPrice }}</del>
            </div>

            <NuxtLink :to="productHref" class="text-inherit no-underline focus-visible:underline focus-visible:outline-hidden">
                <h3 class="line-clamp-2 min-h-10 text-sm leading-5 font-medium text-slate-900 group-hover:text-amber-900">
                    {{ product.title }}
                </h3>
            </NuxtLink>

            <div v-if="averageRating" class="flex items-center gap-1 text-amber-500">
                <span class="flex items-center" aria-hidden="true">
                    <svg
                        v-for="i in 5"
                        :key="i"
                        viewBox="0 0 20 20"
                        class="h-3.5 w-3.5"
                        :class="i <= roundedRating ? 'fill-current' : 'fill-none stroke-current opacity-45'"
                    >
                        <path
                            d="M10 2.5l2.32 4.7 5.18.76-3.75 3.65.88 5.16L10 14.34l-4.63 2.43.88-5.16L2.5 7.96l5.18-.76L10 2.5Z"
                            stroke-width="1.4"
                            stroke-linejoin="round"
                        />
                    </svg>
                </span>
                <span class="sr-only">{{ ratingLabel }}</span>
            </div>

            <p class="flex items-center gap-1.5 text-xs" :class="canAddSelectedVariantToCart ? 'text-emerald-700' : 'text-slate-500'">
                <span class="h-1.5 w-1.5 rounded-full" :class="canAddSelectedVariantToCart ? 'bg-emerald-500' : 'bg-slate-400'" aria-hidden="true"></span>
                {{ stockLabel }}
                <span class="sr-only">· {{ variantLabel }} · {{ taxLabel }}</span>
            </p>

            <div class="mt-auto pt-1">
                <BaseButton
                    type="button"
                    variant="accent"
                    class="min-h-10 w-full px-3 text-sm disabled:bg-slate-100 disabled:text-slate-500"
                    :disabled="adding || !canAddSelectedVariantToCart"
                    @click="addToCart"
                >
                    <span v-if="adding" class="mr-2 inline-flex h-4 w-4 animate-spin rounded-full border-2 border-slate-950/35 border-t-slate-950"></span>
                    <svg v-else-if="canAddSelectedVariantToCart" viewBox="0 0 24 24" fill="none" class="mr-1.5 h-4 w-4" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path d="M3 4h2l1.2 9.2a2 2 0 0 0 2 1.8h7.7a2 2 0 0 0 2-1.5L20 7H7" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                    {{ canAddSelectedVariantToCart ? "Add to cart" : "Unavailable" }}
                </BaseButton>
                <p v-if="errorMessage" class="mt-1 text-xs leading-5 text-rose-700" role="alert">{{ errorMessage }}</p>
            </div>
        </div>
    </article>
</template>
