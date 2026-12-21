<script setup lang="ts">
import { useResizeObserver } from "@vueuse/core"

import type { ProductCardProduct } from "~~/shared/product-card"

import ProductCard from "~/components/Product/ProductCard.vue"
import CarouselArrow from "~/components/Shared/CarouselArrow.vue"
import SectionHeading from "~/components/Shared/SectionHeading.vue"
import { useHorizontalSwipe } from "~/composables/shared/useHorizontalSwipe"

// A titled row of product cards that slides by whole cards: arrows from the sm breakpoint, swipe or drag
// anywhere, and no scrollbar. While `loading`, placeholder cards hold the row's height.
const {
    products,
    linkTo = "",
    linkLabel = "",
    loading = false
} = defineProps<{
    title: string
    products: ProductCardProduct[]
    linkTo?: string
    linkLabel?: string
    loading?: boolean
}>()

const PLACEHOLDER_COUNT = 6
const ITEM_CLASS = "min-w-0 shrink-0 basis-[44%] sm:basis-[31%] md:basis-[23.5%] lg:basis-[calc((100%-3rem)/5)] xl:basis-[calc((100%-3.75rem)/6)]"
// On mobile, two cards or fewer have nothing to slide, so each takes half the row (less half the gap).
// From sm up they keep the usual widths.
const FEW_ITEMS_CLASS = "min-w-0 shrink-0 basis-[calc(50%-0.375rem)] sm:basis-[31%] md:basis-[23.5%] lg:basis-[calc((100%-3rem)/5)] xl:basis-[calc((100%-3.75rem)/6)]"
const FEW_ITEMS_MAX = 2

const itemClass = computed<string>(() => (products.length <= FEW_ITEMS_MAX ? FEW_ITEMS_CLASS : ITEM_CLASS))

// Pulling past either end moves the track only this fraction of the distance.
const EDGE_RESISTANCE = 0.35
// A flick carries on as if the track kept its release speed (pixels per millisecond) for this long,
// so a fast flick moves further than a slow drag of the same length, as native scrolling does.
const MOMENTUM_MS = 100

const headingId = useId()
const trackId = useId()
const viewport = useTemplateRef<HTMLElement>("viewport")
const track = useTemplateRef<HTMLElement>("track")

// The track moves by whole cards. Card positions are measured, so the card widths and gaps
// can stay in the template classes for each breakpoint.
const startIndex = ref<number>(0)
const itemOffsets = ref<number[]>([])
const itemStride = ref<number>(0)
const maxOffset = ref<number>(0)
const visibleCount = ref<number>(1)

const lastStartIndex = computed<number>(() => {
    const index = itemOffsets.value.findIndex((offset) => offset >= maxOffset.value - 1)
    return index === -1 ? Math.max(itemOffsets.value.length - 1, 0) : index
})
const baseOffset = computed<number>(() => Math.min(itemOffsets.value[startIndex.value] ?? 0, maxOffset.value))
const canScrollBack = computed<boolean>(() => baseOffset.value > 1)
const canScrollForward = computed<boolean>(() => baseOffset.value < maxOffset.value - 1)

const { dragOffset, dragging, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onClickCapture } = useHorizontalSwipe(viewport, {
    enabled: () => maxOffset.value > 0,
    onRelease(offset, velocity) {
        const stride = itemStride.value || 1
        const cards = Math.round(-(offset + velocity * MOMENTUM_MS) / stride)
        // A short flick still moves one card.
        moveBy(cards === 0 && Math.abs(offset) > 30 ? -Math.sign(offset) : cards)
    }
})

const trackStyle = computed(() => {
    let position = baseOffset.value - dragOffset.value

    if (position < 0) {
        position *= EDGE_RESISTANCE
    } else if (position > maxOffset.value) {
        position = maxOffset.value + (position - maxOffset.value) * EDGE_RESISTANCE
    }

    return { transform: `translateX(${-position}px)` }
})

function measure(): void {
    const list = track.value

    if (!list) {
        return
    }

    const items = Array.from(list.children) as HTMLElement[]
    itemOffsets.value = items.map((item) => item.offsetLeft)
    itemStride.value = items.length > 1 ? (items[1]?.offsetLeft ?? 0) - (items[0]?.offsetLeft ?? 0) : (items[0]?.offsetWidth ?? 0)
    maxOffset.value = Math.max(list.scrollWidth - list.clientWidth, 0)
    visibleCount.value = itemStride.value ? Math.max(Math.floor((list.clientWidth + 1) / itemStride.value), 1) : 1
    startIndex.value = Math.min(startIndex.value, lastStartIndex.value)
}

function moveBy(cards: number): void {
    startIndex.value = Math.min(Math.max(startIndex.value + cards, 0), lastStartIndex.value)
}

function scrollByPage(direction: 1 | -1): void {
    moveBy(direction * visibleCount.value)
}

// Keyboard users tab through every card, so bring a focused card that is out of view into view.
function onFocusIn(event: FocusEvent): void {
    const item = (event.target as HTMLElement | null)?.closest("li")
    const index = item ? Array.from(track.value?.children ?? []).indexOf(item) : -1

    if (index < 0) {
        return
    }

    if (index < startIndex.value) {
        startIndex.value = index
    } else if (index >= startIndex.value + visibleCount.value) {
        moveBy(index - visibleCount.value + 1 - startIndex.value)
    }
}

useResizeObserver(viewport, measure)

watch(
    () => products.length,
    async () => {
        await nextTick()
        measure()
    }
)

onMounted(measure)
</script>

<template>
    <section v-if="products.length || loading" class="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8" :aria-labelledby="headingId">
        <SectionHeading :id="headingId" :title="title" :link-to="linkTo" :link-label="linkLabel" />

        <ul v-if="!products.length" class="flex gap-3 overflow-hidden pb-2" aria-busy="true" :aria-labelledby="headingId">
            <li v-for="n in PLACEHOLDER_COUNT" :key="n" :class="ITEM_CLASS">
                <div class="aspect-square animate-pulse rounded-2xl bg-slate-200"></div>
                <div class="mt-3 h-4 w-3/4 animate-pulse rounded bg-slate-200"></div>
                <div class="mt-2 h-4 w-1/2 animate-pulse rounded bg-slate-200"></div>
            </li>
        </ul>

        <div v-else class="relative">
            <!-- The padding lets cards run to the screen edge on small screens; overflow is clipped at the padding edge. -->
            <div
                ref="viewport"
                class="-mx-4 touch-pan-y overflow-hidden px-4 pb-2 select-none sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 [&_:is(a,img)]:[-webkit-user-drag:none]"
                @pointerdown="onPointerDown"
                @pointermove="onPointerMove"
                @pointerup="onPointerUp"
                @pointercancel="onPointerCancel"
                @click.capture="onClickCapture"
                @dragstart.prevent
            >
                <ul
                    :id="trackId"
                    ref="track"
                    class="relative flex gap-3 will-change-transform"
                    :class="dragging ? '' : 'transition-transform duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'"
                    :style="trackStyle"
                    :aria-labelledby="headingId"
                    @focusin="onFocusIn"
                >
                    <li v-for="product in products" :key="product.id" :class="itemClass">
                        <ProductCard :product="product" />
                    </li>
                </ul>
            </div>

            <CarouselArrow
                v-show="canScrollBack"
                direction="previous"
                class="left-1 lg:-left-5"
                :controls="trackId"
                :label="$t('product.carouselPrevious', { title })"
                @click="scrollByPage(-1)"
            />
            <CarouselArrow
                v-show="canScrollForward"
                direction="next"
                class="right-1 lg:-right-5"
                :controls="trackId"
                :label="$t('product.carouselNext', { title })"
                @click="scrollByPage(1)"
            />
        </div>
    </section>
</template>
