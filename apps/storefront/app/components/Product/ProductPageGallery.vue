<script setup lang="ts">
import type { ProductGalleryImage } from "~/types/product"

import CarouselArrow from "~/components/Shared/CarouselArrow.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { resistPastEdges, useHorizontalSwipe } from "~/composables/shared/useHorizontalSwipe"

const { t } = useI18n()

// Product images: one row to swipe or drag through at every size, so no image is downloaded for a layout that is not
// shown. Large screens add a thumbnail column and arrows, smaller ones an image counter and dots. The page owns the
// active index.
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
const viewport = useTemplateRef<HTMLElement>("viewport")
const hasMany = computed<boolean>(() => productImages.length > 1)

const { dragOffset, dragging, swipeHandlers } = useHorizontalSwipe(viewport, {
    enabled: () => hasMany.value,
    onRelease(offset) {
        // Same feel as the product card rows: a short flick is enough to move one image.
        if (Math.abs(offset) > 30) {
            emit("select-image", Math.min(Math.max(activeImageIndex - Math.sign(offset), 0), productImages.length - 1))
        }
    }
})

const trackStyle = computed(() => {
    const back = activeImageIndex === 0 ? 0 : Infinity
    const forward = activeImageIndex === productImages.length - 1 ? 0 : Infinity
    const offset = resistPastEdges(dragOffset.value, back, forward)
    return { transform: `translateX(calc(${activeImageIndex * -100}% + ${offset}px))` }
})

function imageAlt(index: number): string {
    return hasMany.value ? t("product.gallery.imageOf", { title: productTitle, index: index + 1, total: productImages.length }) : productTitle
}

function step(direction: 1 | -1): void {
    emit("select-image", (activeImageIndex + direction + productImages.length) % productImages.length)
}
</script>

<template>
    <!-- Until the page splits into two columns at md, cap the square image so it doesn't fill a tablet screen. -->
    <div class="relative min-w-0 sm:mx-auto sm:w-full sm:max-w-md md:mx-0 md:max-w-none">
        <span
            v-if="discountPercent"
            class="ui-sale-badge absolute top-3 left-3 z-10 px-2.5 py-1.5 lg:left-[calc(4.5rem+1.5rem)]"
        >
            −{{ discountPercent }}%
        </span>

        <div class="lg:grid lg:gap-4" :class="{ 'lg:grid-cols-[4.5rem_minmax(0,1fr)]': hasMany }">
            <ul
                v-if="hasMany"
                class="hidden max-h-[36rem] content-start gap-2 overflow-y-auto [scrollbar-width:none] lg:grid [&::-webkit-scrollbar]:hidden"
                :aria-label="$t('product.gallery.images')"
            >
                <li v-for="(image, index) in productImages" :key="image.id">
                    <button
                        type="button"
                        class="block w-full overflow-hidden rounded-xl border-2 bg-white transition motion-reduce:transition-none"
                        :class="index === activeImageIndex ? 'border-slate-900' : 'border-transparent hover:border-slate-300'"
                        :aria-label="$t('product.gallery.showImage', { number: index + 1 })"
                        :aria-controls="mainImageId"
                        :aria-current="index === activeImageIndex"
                        @click="emit('select-image', index)"
                    >
                        <NuxtImage :src="image.src" alt="" width="144" height="144" loading="lazy" class="aspect-square w-full object-cover" />
                    </button>
                </li>
            </ul>

            <div class="relative -mx-4 sm:mx-0">
                <div
                    :id="mainImageId"
                    ref="viewport"
                    class="ui-swipe-viewport sm:rounded-2xl lg:border lg:border-slate-200"
                    v-bind="swipeHandlers"
                >
                    <!-- Thumbnails and arrows can jump several images, so large screens switch without sliding past them. -->
                    <div
                        class="ui-swipe-track flex lg:transition-none"
                        :class="{ 'transition-none': dragging }"
                        :style="trackStyle"
                    >
                        <div v-for="(image, index) in productImages" :key="image.id" class="w-full shrink-0" :aria-hidden="index === activeImageIndex ? undefined : 'true'">
                            <!-- The images on either side load early, so a swipe never shows a gap, but after the visible one. -->
                            <NuxtImage
                                :src="image.src"
                                :alt="imageAlt(index)"
                                width="1000"
                                height="1000"
                                sizes="xs:100vw sm:100vw md:50vw xl:640px"
                                :loading="Math.abs(index - activeImageIndex) <= 1 ? 'eager' : 'lazy'"
                                :fetchpriority="index === 0 ? 'high' : index === activeImageIndex ? 'auto' : 'low'"
                                class="aspect-square w-full bg-white object-cover"
                            />
                        </div>
                    </div>
                </div>
                <template v-if="hasMany">
                    <span class="absolute right-3 bottom-3 rounded-full bg-slate-950/70 px-2.5 py-1 text-xs font-semibold text-white lg:hidden" aria-hidden="true">
                        {{ activeImageIndex + 1 }} / {{ productImages.length }}
                    </span>
                    <div class="hidden lg:contents">
                        <CarouselArrow direction="previous" class="left-3" :controls="mainImageId" :label="$t('product.gallery.previous')" @click="step(-1)" />
                        <CarouselArrow direction="next" class="right-3" :controls="mainImageId" :label="$t('product.gallery.next')" @click="step(1)" />
                    </div>
                </template>
            </div>
        </div>

        <div v-if="hasMany" class="mt-3 flex justify-center gap-1.5 lg:hidden">
            <button
                v-for="(image, index) in productImages"
                :key="`${image.id}-dot`"
                type="button"
                class="h-2 rounded-full transition-all motion-reduce:transition-none"
                :class="index === activeImageIndex ? 'w-6 bg-slate-900' : 'w-2 bg-slate-300'"
                :aria-label="$t('product.gallery.showImage', { number: index + 1 })"
                :aria-current="index === activeImageIndex"
                @click="emit('select-image', index)"
            ></button>
        </div>
    </div>
</template>
