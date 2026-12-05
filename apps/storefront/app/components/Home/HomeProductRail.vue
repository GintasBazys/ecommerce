<script setup lang="ts">
import { useResizeObserver } from "@vueuse/core"

import type { ProductDTO } from "@medusajs/types"

import HomeSectionHeading from "~/components/Home/HomeSectionHeading.vue"
import ProductCard from "~/components/Product/ProductCard.vue"
import { useHorizontalSwipe } from "~/composables/shared/useHorizontalSwipe"

const props = defineProps<{
    title: string
    products: ProductDTO[]
    linkTo?: string
    linkLabel?: string
}>()

// Pulling past either end moves the track only this fraction of the distance.
const EDGE_RESISTANCE = 0.35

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
    onRelease(offset) {
        const stride = itemStride.value || 1
        const cards = Math.round(-offset / stride)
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
    () => props.products.length,
    async () => {
        await nextTick()
        measure()
    }
)

onMounted(measure)
</script>

<template>
    <section v-if="products.length" class="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8" :aria-labelledby="headingId">
        <HomeSectionHeading :id="headingId" :title="title" :link-to="linkTo" :link-label="linkLabel" />

        <div class="relative">
            <!-- The padding lets cards run to the screen edge on small screens; overflow is clipped at the padding edge. -->
            <div
                ref="viewport"
                class="-mx-4 touch-pan-y overflow-hidden px-4 pb-2 select-none sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0"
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
                    class="relative flex gap-3"
                    :class="dragging ? '' : 'transition-transform duration-300 ease-out motion-reduce:transition-none'"
                    :style="trackStyle"
                    :aria-labelledby="headingId"
                    @focusin="onFocusIn"
                >
                    <li
                        v-for="product in products"
                        :key="product.id"
                        class="min-w-0 shrink-0 basis-[44%] sm:basis-[31%] md:basis-[23.5%] lg:basis-[calc((100%-3rem)/5)] xl:basis-[calc((100%-3.75rem)/6)]"
                    >
                        <ProductCard :product="product" />
                    </li>
                </ul>
            </div>

            <button
                v-show="canScrollBack"
                type="button"
                class="absolute top-1/2 left-1 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-slate-800 shadow-md ring-1 ring-slate-200 transition hover:bg-white focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden sm:inline-flex lg:-left-5"
                :aria-controls="trackId"
                :aria-label="`Previous ${title} products`"
                @click="scrollByPage(-1)"
            >
                <svg viewBox="0 0 20 20" fill="currentColor" class="h-5 w-5" aria-hidden="true">
                    <path fill-rule="evenodd" d="M12.79 5.23a.75.75 0 0 1-.02 1.06L8.83 10l3.94 3.71a.75.75 0 1 1-1.04 1.08l-4.5-4.25a.75.75 0 0 1 0-1.08l4.5-4.25a.75.75 0 0 1 1.06.02Z" clip-rule="evenodd" />
                </svg>
            </button>
            <button
                v-show="canScrollForward"
                type="button"
                class="absolute top-1/2 right-1 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-slate-800 shadow-md ring-1 ring-slate-200 transition hover:bg-white focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden sm:inline-flex lg:-right-5"
                :aria-controls="trackId"
                :aria-label="`Next ${title} products`"
                @click="scrollByPage(1)"
            >
                <svg viewBox="0 0 20 20" fill="currentColor" class="h-5 w-5" aria-hidden="true">
                    <path fill-rule="evenodd" d="M7.21 14.77a.75.75 0 0 1 .02-1.06L11.17 10 7.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02Z" clip-rule="evenodd" />
                </svg>
            </button>
        </div>
    </section>
</template>
