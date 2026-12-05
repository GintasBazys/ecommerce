<script setup lang="ts">
import type { HomeBanner } from "~~/shared/home-content"

import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { useHorizontalSwipe } from "~/composables/shared/useHorizontalSwipe"

const props = defineProps<{
    slides: HomeBanner[]
    sideBanners: HomeBanner[]
}>()

const img = useImage()
const { localizedPath } = useLocalizedPath()
const carouselId = useId()
// The track holds a copy of the last slide before the first and of the first after the last,
// so wrapping around animates one step instead of sweeping back across every slide.
const SLIDE_TRANSITION_MS = 300
const trackPosition = ref<number>(1)
const jumping = ref<boolean>(false)
let settleTimer: ReturnType<typeof setTimeout> | null = null
const loops = computed<boolean>(() => props.slides.length > 1)
const activeIndex = computed<number>(() => {
    const count = props.slides.length
    return loops.value ? (trackPosition.value - 1 + count) % count : 0
})
const trackSlides = computed(() => {
    const real = props.slides.map((slide, index) => ({ slide, key: slide.id, index, clone: false }))
    const first = props.slides[0]
    const last = props.slides[props.slides.length - 1]

    if (!loops.value || !first || !last) {
        return real
    }

    return [
        { slide: last, key: `clone-before-${last.id}`, index: props.slides.length - 1, clone: true },
        ...real,
        { slide: first, key: `clone-after-${first.id}`, index: 0, clone: true }
    ]
})
const visibleSideBanners = computed<HomeBanner[]>(() => props.sideBanners.slice(0, 2))

function linkFor(banner: HomeBanner): string {
    return resolveBannerLink(banner.link_url, localizedPath)
}

// SVG banners are already resolution independent, so they skip the image optimizer.
function imageSrc(url: string, width: number): string {
    return url.toLowerCase().endsWith(".svg") ? url : img(url, { width, format: "webp", quality: 80 })
}

function showSlide(index: number): void {
    moveTo(index + 1)
}

function step(delta: number): void {
    moveTo(trackPosition.value + delta)
}

function moveTo(position: number): void {
    if (!loops.value) {
        return
    }

    // Still on a copy from a quick previous move: land on the real slide first.
    settleOnRealSlide()
    trackPosition.value = Math.min(Math.max(position, 0), props.slides.length + 1)

    if (settleTimer) {
        clearTimeout(settleTimer)
    }

    settleTimer = setTimeout(settleOnRealSlide, SLIDE_TRANSITION_MS + 50)
}

// After the animation reaches a copy, swap to the real slide it shows without animating.
function settleOnRealSlide(): void {
    const count = props.slides.length
    if (trackPosition.value >= 1 && trackPosition.value <= count) {
        return
    }

    jumping.value = true
    trackPosition.value = trackPosition.value < 1 ? count : 1

    if (import.meta.client) {
        requestAnimationFrame(() => requestAnimationFrame(() => (jumping.value = false)))
    } else {
        jumping.value = false
    }
}

watch(
    () => props.slides.length,
    () => {
        trackPosition.value = 1
    }
)

onBeforeUnmount(() => {
    if (settleTimer) {
        clearTimeout(settleTimer)
    }
})

const viewport = useTemplateRef<HTMLElement>("viewport")
const { dragOffset, dragging, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onClickCapture } = useHorizontalSwipe(viewport, {
    enabled: () => props.slides.length > 1,
    onRelease(offset) {
        const width = viewport.value?.clientWidth ?? 0
        const threshold = Math.min(80, Math.max(40, width * 0.2))

        if (offset <= -threshold) {
            step(1)
        } else if (offset >= threshold) {
            step(-1)
        }
    }
})

const trackStyle = computed(() => ({
    transform: `translateX(calc(${(loops.value ? trackPosition.value : 0) * -100}% + ${dragOffset.value}px))`
}))
</script>

<template>
    <div v-if="slides.length || sideBanners.length" class="mx-auto grid w-full max-w-7xl gap-3 px-4 pt-4 sm:px-6 lg:grid-cols-3 lg:pt-6">
        <section
            v-if="slides.length"
            class="relative overflow-hidden rounded-3xl bg-slate-100"
            :class="visibleSideBanners.length ? 'lg:col-span-2' : 'lg:col-span-3'"
            aria-roledescription="carousel"
            aria-label="Featured offers"
        >
            <div
                ref="viewport"
                class="touch-pan-y overflow-hidden select-none"
                @pointerdown="onPointerDown"
                @pointermove="onPointerMove"
                @pointerup="onPointerUp"
                @pointercancel="onPointerCancel"
                @click.capture="onClickCapture"
                @dragstart.prevent
            >
                <div
                    :id="carouselId"
                    class="flex items-start"
                    :class="dragging || jumping ? '' : 'transition-transform duration-300 ease-out motion-reduce:transition-none'"
                    :style="trackStyle"
                    aria-live="polite"
                >
                    <div
                        v-for="{ slide, key, index, clone } in trackSlides"
                        :key="key"
                        class="w-full shrink-0"
                        :role="clone ? undefined : 'group'"
                        :aria-roledescription="clone ? undefined : 'slide'"
                        :aria-label="clone ? undefined : `${index + 1} of ${slides.length}`"
                        :aria-hidden="!clone && index === activeIndex ? undefined : 'true'"
                        :inert="clone || index !== activeIndex"
                    >
                        <NuxtLink
                            :to="linkFor(slide)"
                            class="block focus-visible:ring-4 focus-visible:ring-amber-300 focus-visible:outline-hidden focus-visible:ring-inset"
                        >
                            <picture>
                                <source
                                    v-if="slide.mobile_image_url"
                                    media="(max-width: 639px)"
                                    :srcset="imageSrc(slide.mobile_image_url, 800)"
                                />
                                <img
                                    :src="imageSrc(slide.image_url, 1600)"
                                    :srcset="
                                        slide.image_url.toLowerCase().endsWith('.svg')
                                            ? undefined
                                            : `${imageSrc(slide.image_url, 800)} 800w, ${imageSrc(slide.image_url, 1600)} 1600w`
                                    "
                                    sizes="(max-width: 1023px) 100vw, 860px"
                                    :alt="slide.alt_text"
                                    width="1600"
                                    height="640"
                                    :loading="index === 0 ? 'eager' : 'lazy'"
                                    :fetchpriority="index === 0 && !clone ? 'high' : 'auto'"
                                    decoding="async"
                                    class="block w-full object-cover"
                                    :class="slide.mobile_image_url ? 'aspect-square sm:aspect-5/2' : 'aspect-5/2'"
                                />
                            </picture>
                        </NuxtLink>
                    </div>
                </div>
            </div>

            <template v-if="slides.length > 1">
                <button
                    type="button"
                    class="absolute top-1/2 left-3 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-md transition hover:bg-white focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden sm:inline-flex"
                    :aria-controls="carouselId"
                    aria-label="Previous slide"
                    @click="step(-1)"
                >
                    <svg viewBox="0 0 20 20" fill="currentColor" class="h-5 w-5" aria-hidden="true">
                        <path
                            fill-rule="evenodd"
                            d="M12.79 5.23a.75.75 0 0 1-.02 1.06L8.83 10l3.94 3.71a.75.75 0 1 1-1.04 1.08l-4.5-4.25a.75.75 0 0 1 0-1.08l4.5-4.25a.75.75 0 0 1 1.06.02Z"
                            clip-rule="evenodd"
                        />
                    </svg>
                </button>
                <button
                    type="button"
                    class="absolute top-1/2 right-3 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-md transition hover:bg-white focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden sm:inline-flex"
                    :aria-controls="carouselId"
                    aria-label="Next slide"
                    @click="step(1)"
                >
                    <svg viewBox="0 0 20 20" fill="currentColor" class="h-5 w-5" aria-hidden="true">
                        <path
                            fill-rule="evenodd"
                            d="M7.21 14.77a.75.75 0 0 1 .02-1.06L11.17 10 7.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02Z"
                            clip-rule="evenodd"
                        />
                    </svg>
                </button>
                <div class="absolute inset-x-0 bottom-1 flex justify-center">
                    <!-- The padding gives each dot a touch target of about 26px; on phones they are the only slide controls. -->
                    <button
                        v-for="(slide, index) in slides"
                        :key="slide.id"
                        type="button"
                        class="group rounded-full p-2 focus-visible:outline-hidden"
                        :aria-label="`Show slide ${index + 1}: ${slide.title}`"
                        :aria-current="index === activeIndex ? 'true' : undefined"
                        :aria-controls="carouselId"
                        @click="showSlide(index)"
                    >
                        <span
                            class="block h-2.5 rounded-full transition-all group-focus-visible:ring-2 group-focus-visible:ring-amber-300"
                            :class="index === activeIndex ? 'w-6 bg-white' : 'w-2.5 bg-white/60 group-hover:bg-white/80'"
                        ></span>
                    </button>
                </div>
            </template>
        </section>

        <div
            v-if="visibleSideBanners.length"
            class="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:grid-rows-2"
            :class="slides.length ? '' : 'lg:col-span-3 lg:grid-cols-2 lg:grid-rows-1'"
        >
            <NuxtLink
                v-for="banner in visibleSideBanners"
                :key="banner.id"
                :to="linkFor(banner)"
                class="block overflow-hidden rounded-3xl bg-slate-100 focus-visible:ring-4 focus-visible:ring-amber-300 focus-visible:outline-hidden"
            >
                <NuxtImage
                    :src="banner.image_url"
                    :alt="banner.alt_text"
                    width="800"
                    height="320"
                    sizes="xs:50vw lg:430px"
                    loading="eager"
                    class="h-full w-full object-cover"
                />
            </NuxtLink>
        </div>
    </div>
</template>
