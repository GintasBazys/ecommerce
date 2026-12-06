<script setup lang="ts">
import type { ProductGalleryImage } from "~/types/product"

import CarouselArrow from "~/components/Shared/CarouselArrow.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"

// Product images: on large screens a thumbnail column beside the main image, with arrows; on smaller screens
// a swipeable row with an image counter. The page owns the active index so both views stay in step.
const { productTitle, productImages, activeImageIndex, discountPercent = null } = defineProps<{
    productTitle: string
    productImages: ProductGalleryImage[]
    activeImageIndex: number
    discountPercent?: number | null
}>()

const emit = defineEmits<{
    "select-image": [index: number]
}>()

const mainImageId = useId()
const mobileTrack = useTemplateRef<HTMLElement>("mobileTrack")
const activeImage = computed<ProductGalleryImage | null>(() => productImages[activeImageIndex] ?? productImages[0] ?? null)
const hasMany = computed<boolean>(() => productImages.length > 1)

function imageAlt(index: number): string {
    return hasMany.value ? `${productTitle}, image ${index + 1} of ${productImages.length}` : productTitle
}

function step(direction: 1 | -1): void {
    emit("select-image", (activeImageIndex + direction + productImages.length) % productImages.length)
}

function selectOnMobile(index: number): void {
    emit("select-image", index)
    const slide = mobileTrack.value?.children.item(index)

    if (slide instanceof HTMLElement) {
        mobileTrack.value?.scrollTo({ left: slide.offsetLeft, behavior: "smooth" })
    }
}

function syncFromScroll(): void {
    const track = mobileTrack.value

    if (track?.clientWidth) {
        const index = Math.round(track.scrollLeft / track.clientWidth)
        emit("select-image", Math.min(Math.max(index, 0), productImages.length - 1))
    }
}
</script>

<template>
    <div class="relative min-w-0">
        <span
            v-if="discountPercent"
            class="absolute top-3 left-3 z-10 inline-flex items-center rounded-lg bg-rose-600 px-2.5 py-1.5 text-sm leading-none font-bold text-white lg:left-[calc(4.5rem+1.5rem)]"
        >
            −{{ discountPercent }}%
        </span>

        <!-- Small screens: swipe between images; the scrollbar is hidden, the counter and dots show position. -->
        <div class="relative lg:hidden">
            <div
                ref="mobileTrack"
                class="-mx-4 flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] sm:mx-0 sm:rounded-2xl [&::-webkit-scrollbar]:hidden"
                @scroll.passive="syncFromScroll"
            >
                <div v-for="(image, index) in productImages" :key="image.id" class="w-full shrink-0 snap-center">
                    <NuxtImage
                        :src="image.src"
                        :alt="imageAlt(index)"
                        width="800"
                        height="800"
                        sizes="xs:100vw sm:100vw md:100vw"
                        :loading="index === 0 ? 'eager' : 'lazy'"
                        :fetchpriority="index === 0 ? 'high' : 'auto'"
                        class="aspect-square w-full bg-white object-cover"
                    />
                </div>
            </div>
            <span v-if="hasMany" class="absolute right-3 bottom-3 rounded-full bg-slate-950/70 px-2.5 py-1 text-xs font-semibold text-white" aria-hidden="true">
                {{ activeImageIndex + 1 }} / {{ productImages.length }}
            </span>
        </div>
        <div v-if="hasMany" class="mt-3 flex justify-center gap-1.5 lg:hidden">
            <button
                v-for="(image, index) in productImages"
                :key="`${image.id}-dot`"
                type="button"
                class="h-2 rounded-full transition-all motion-reduce:transition-none"
                :class="index === activeImageIndex ? 'w-6 bg-slate-900' : 'w-2 bg-slate-300'"
                :aria-label="`Show image ${index + 1}`"
                :aria-current="index === activeImageIndex"
                @click="selectOnMobile(index)"
            ></button>
        </div>

        <!-- Large screens: thumbnail column and the selected image. -->
        <div class="hidden gap-4 lg:grid" :class="hasMany ? 'grid-cols-[4.5rem_minmax(0,1fr)]' : 'grid-cols-1'">
            <ul v-if="hasMany" class="grid max-h-[36rem] content-start gap-2 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Product images">
                <li v-for="(image, index) in productImages" :key="image.id">
                    <button
                        type="button"
                        class="block w-full overflow-hidden rounded-xl border-2 bg-white transition motion-reduce:transition-none"
                        :class="index === activeImageIndex ? 'border-slate-900' : 'border-transparent hover:border-slate-300'"
                        :aria-label="`Show image ${index + 1}`"
                        :aria-controls="mainImageId"
                        :aria-current="index === activeImageIndex"
                        @click="emit('select-image', index)"
                    >
                        <NuxtImage :src="image.src" alt="" width="144" height="144" loading="lazy" class="aspect-square w-full object-cover" />
                    </button>
                </li>
            </ul>

            <div class="relative">
                <NuxtImage
                    :id="mainImageId"
                    :src="activeImage?.src || '/images/placeholder.png'"
                    :alt="imageAlt(activeImageIndex)"
                    width="1000"
                    height="1000"
                    sizes="lg:50vw xl:640px"
                    loading="eager"
                    class="aspect-square w-full rounded-2xl border border-slate-200 bg-white object-cover"
                />
                <template v-if="hasMany">
                    <CarouselArrow direction="previous" class="left-3" :controls="mainImageId" label="Previous image" @click="step(-1)" />
                    <CarouselArrow direction="next" class="right-3" :controls="mainImageId" label="Next image" @click="step(1)" />
                </template>
            </div>
        </div>
    </div>
</template>
