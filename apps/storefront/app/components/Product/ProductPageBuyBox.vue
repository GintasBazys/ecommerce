<script setup lang="ts">
import type { ProductDTO, ProductVariantDTO } from "@medusajs/types"
import type { ProductOptionGroup } from "~/utils/productOptions"
import type { ProductCardProduct } from "~~/shared/product-card"

import ProductRestockForm from "~/components/Product/ProductRestockForm.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import StarRating from "~/components/Shared/StarRating.vue"
import { useWishlistToggle } from "~/composables/wishlist/useWishlistToggle"
import { toProductCard } from "~~/shared/product-card"
import { canRequestRestock } from "~~/shared/variant-availability"

const { t } = useI18n()

// Everything needed to decide and buy, top to bottom: what it is, what it costs, which option, whether it
// can ship, then the buy controls and the delivery and returns promises.
const props = defineProps<{
    product: ProductDTO
    title: string
    subtitle?: string | null
    summary: string
    category: { name: string; to: string } | null
    rating: number | null
    reviewCount: number
    // Reviews are still loading: the rating line keeps its space without showing a number yet.
    ratingLoading?: boolean
    displayPrice: string
    originalPrice: string
    discountPercent: number | null
    isOnSale: boolean
    taxLabel: string
    optionGroups: ProductOptionGroup[]
    selectedVariant: ProductVariantDTO | null
    inStock: boolean
    maxStock: number
    adding: boolean
    errorMessage: string | null
    customerEmail?: string | null
}>()

const quantity = defineModel<number>("quantity", { required: true })

const emit = defineEmits<{
    "select-option": [optionId: string, value: string]
    "add-to-cart": []
}>()

// Low stock is only shown for counted stock that cannot be backordered.
const LOW_STOCK_THRESHOLD = 5

// The wishlist shows saved products as product cards.
const productCard = computed<ProductCardProduct>(() => toProductCard(props.product))
const wishlist = useWishlistToggle(productCard)
const showOptions = computed<boolean>(() => (props.product.variants?.length ?? 0) > 1)
const lowStockCount = computed<number | null>(() => {
    const variant = props.selectedVariant
    const count = variant?.inventory_quantity ?? 0

    return props.inStock && variant?.manage_inventory && !variant.allow_backorder && count <= LOW_STOCK_THRESHOLD ? count : null
})
const stockLabel = computed<string>(() => {
    if (!props.inStock) {
        return t("product.outOfStock")
    }

    return lowStockCount.value ? t("product.onlyLeft", { count: lowStockCount.value }) : t("product.inStock")
})
const reviewLabel = computed<string>(() => t("reviews.count", props.reviewCount))
</script>

<template>
    <div class="grid grid-cols-1 content-start gap-5">
        <div>
            <NuxtLinkLocale v-if="category" :to="category.to" class="text-sm font-semibold text-accent-900 hover:underline">{{ category.name }}</NuxtLinkLocale>
            <h1 class="mt-1 text-2xl leading-tight font-bold tracking-tight text-ink-primary sm:text-3xl">{{ title }}</h1>
            <p v-if="subtitle" class="mt-1 text-base text-ink-muted">{{ subtitle }}</p>

            <span v-if="ratingLoading" class="mt-2 block h-5 w-36 animate-pulse rounded bg-slate-200" aria-hidden="true"></span>
            <a v-else-if="rating" href="#reviews" class="mt-2 inline-flex items-center gap-2 text-sm text-ink-secondary hover:underline">
                <StarRating :rating="rating" />
                <span><span class="font-semibold text-ink-primary">{{ $n(rating, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }}</span> · {{ reviewLabel }}</span>
            </a>
            <a v-else href="#reviews" class="mt-2 inline-block text-sm text-ink-muted underline-offset-2 hover:underline">{{ $t("reviews.none") }}</a>
        </div>

        <div v-if="displayPrice">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span class="text-3xl leading-none font-bold" :class="isOnSale ? 'text-danger-700' : 'text-ink-primary'">{{ displayPrice }}</span>
                <template v-if="isOnSale && originalPrice">
                    <del class="text-lg text-ink-subtle"><span class="sr-only">{{ $t("product.originalPrice") }} </span>{{ originalPrice }}</del>
                    <span v-if="discountPercent" class="ui-sale-badge">−{{ discountPercent }}%</span>
                </template>
            </div>
            <p v-if="taxLabel" class="mt-1.5 text-sm text-ink-subtle">{{ taxLabel }}</p>
        </div>
        <p v-else class="text-base font-semibold text-ink-secondary">{{ $t("product.priceUnavailableRegion") }}</p>

        <p v-if="summary" class="text-sm leading-6 text-ink-secondary">
            <span class="line-clamp-3">{{ summary }}</span>
            <a href="#details" class="mt-1 inline-block font-semibold text-ink-primary underline underline-offset-2">{{ $t("product.details") }}</a>
        </p>

        <div v-if="showOptions" class="grid gap-4">
            <fieldset v-for="group in optionGroups" :key="group.id">
                <legend class="text-sm text-ink-secondary">
                    {{ group.title }}: <span class="font-semibold text-ink-primary">{{ group.selectedValue || $t("product.choose") }}</span>
                </legend>
                <div class="mt-2 flex flex-wrap gap-2">
                    <button
                        v-for="option in group.values"
                        :key="option.value"
                        type="button"
                        class="min-h-11 min-w-12 rounded-lg border px-3 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden motion-reduce:transition-none"
                        :class="
                            option.selected
                                ? 'border-slate-950 bg-slate-950 text-white'
                                : option.available
                                    ? 'border-slate-300 bg-white text-ink-primary hover:border-slate-950'
                                    : 'border-slate-200 bg-surface-soft text-slate-400 line-through hover:border-slate-400'
                        "
                        :aria-pressed="option.selected"
                        :aria-label="option.available ? option.value : $t('product.optionOutOfStock', { value: option.value })"
                        @click="emit('select-option', group.id, option.value)"
                    >
                        {{ option.value }}
                    </button>
                </div>
            </fieldset>
        </div>

        <p class="flex items-center gap-2 text-sm font-semibold" :class="inStock ? (lowStockCount ? 'text-accent-800' : 'text-success-700') : 'text-ink-muted'">
            <span class="h-2 w-2 rounded-full" :class="inStock ? (lowStockCount ? 'bg-accent-500' : 'bg-success-500') : 'bg-slate-400'" aria-hidden="true"></span>
            {{ stockLabel }}
        </p>

        <!-- Wraps so the restock form (its Turnstile check is 300px wide) gets a full row and the wishlist button moves below it. -->
        <div class="flex flex-wrap items-start gap-3">
            <template v-if="selectedVariant && inStock">
                <div class="inline-flex h-12 items-center rounded-lg border border-slate-300 bg-white" role="group" :aria-label="$t('quantity.quantity')">
                    <button
                        type="button"
                        class="h-full w-10 text-lg text-ink-secondary hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-40"
                        :disabled="quantity <= 1"
                        :aria-label="$t('quantity.decrease')"
                        @click="quantity -= 1"
                    >
                        −
                    </button>
                    <span class="w-8 text-center text-base font-semibold text-ink-primary" aria-live="polite">{{ quantity }}</span>
                    <button
                        type="button"
                        class="h-full w-10 text-lg text-ink-secondary hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-40"
                        :disabled="quantity >= maxStock"
                        :aria-label="$t('quantity.increase')"
                        @click="quantity += 1"
                    >
                        +
                    </button>
                </div>
                <BaseButton type="button" variant="accent" class="h-12 min-w-0 flex-1 px-5 text-base" :disabled="adding || !displayPrice" @click="emit('add-to-cart')">
                    {{ adding ? $t("product.adding") : $t("product.addToCart") }}
                </BaseButton>
            </template>
            <p v-else-if="!selectedVariant || !canRequestRestock(selectedVariant)" class="min-w-0 flex-1 rounded-lg border border-slate-200 bg-surface-soft px-4 py-3 text-sm text-ink-muted">
                {{ $t("product.optionUnavailable") }}
            </p>
            <ProductRestockForm
                v-else
                :key="selectedVariant.id"
                class="w-full"
                :variant-id="selectedVariant.id"
                :variant-title="selectedVariant.title || title"
                :customer-email="customerEmail"
            />

            <button
                type="button"
                class="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-ink-secondary transition hover:border-slate-950 hover:text-danger-600 disabled:cursor-wait disabled:opacity-60"
                :class="wishlist.saved.value ? 'text-danger-600' : ''"
                :aria-label="wishlist.label.value"
                :disabled="wishlist.busy.value"
                @click="wishlist.toggle"
            >
                <svg viewBox="0 0 24 24" class="h-5 w-5" :fill="wishlist.saved.value ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path d="M12 20.2S4.5 15.7 4.5 9.4A4.4 4.4 0 0 1 12 6.2a4.4 4.4 0 0 1 7.5 3.2c0 6.3-7.5 10.8-7.5 10.8Z" stroke-linejoin="round" />
                </svg>
            </button>
        </div>

        <p v-if="errorMessage" class="rounded-lg border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700" role="alert">{{ errorMessage }}</p>

        <ul class="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white text-sm">
            <li class="flex items-center gap-3 px-4 py-3">
                <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-ink-subtle" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path d="M3 7h11v8H3zM14 10h3l4 4v1h-7z" />
                    <circle cx="7.5" cy="17.5" r="1.5" />
                    <circle cx="17.5" cy="17.5" r="1.5" />
                </svg>
                <span class="flex-1 text-ink-secondary">{{ $t("product.perks.delivery") }}</span>
                <NuxtLinkLocale to="/shipping" class="font-semibold text-ink-primary underline underline-offset-2">{{ $t("product.perks.options") }}</NuxtLinkLocale>
            </li>
            <li class="flex items-center gap-3 px-4 py-3">
                <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-ink-subtle" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path d="M4 4v6h6M20 20v-6h-6M20 9A8 8 0 0 0 6.3 5.3L4 7M4 15a8 8 0 0 0 13.7 3.7L20 17" />
                </svg>
                <span class="flex-1 text-ink-secondary">{{ $t("product.perks.returns") }}</span>
                <NuxtLinkLocale to="/returns" class="font-semibold text-ink-primary underline underline-offset-2">{{ $t("product.perks.details") }}</NuxtLinkLocale>
            </li>
            <li class="flex items-center gap-3 px-4 py-3">
                <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-ink-subtle" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path d="M12 3l7 3v5c0 4.4-2.9 8.4-7 9-4.1-.6-7-4.6-7-9V6z" />
                    <path d="m9.5 12 1.7 1.7 3.3-3.4" />
                </svg>
                <span class="flex-1 text-ink-secondary">{{ $t("product.perks.secure") }}</span>
            </li>
        </ul>
    </div>
</template>
