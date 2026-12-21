<script setup lang="ts">
import type { ProductGalleryImage } from "~/types/product"

import CarouselArrow from "~/components/Shared/CarouselArrow.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { useHorizontalSwipe } from "~/composables/shared/useHorizontalSwipe"

const { t } = useI18n()

// Product images: on large screens a thumbnail column beside the main image, with arrows; on smaller screens
// a row to swipe or drag through, with an image counter and dots. The page owns the active index so both
// views stay in step.
const { productTitle, productImages, activeImageIndex, discountPercent = null } = defineProps<{
    productTitle: string
    productImages: ProductGalleryImage[]
    activeImageIndex: number
    discountPercent?: number | null
}>()

const emit = defineEmits<{
    "select-image": [index: number]
}>()

// Pulling past the first or last image moves the row only this fraction of the distance.
const EDGE_RESISTANCE = 0.35

const mainImageId = useId()
const mobileViewport = useTemplateRef<HTMLElement>("mobileViewport")
const activeImage = computed<ProductGalleryImage | null>(() => productImages[activeImageIndex] ?? productImages[0] ?? null)
const hasMany = computed<boolean>(() => productImages.length > 1)

const { dragOffset, dragging, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onClickCapture } = useHorizontalSwipe(mobileViewport, {
    enabled: () => hasMany.value,
    onRelease(offset) {
        // Same feel as the product card rows: a short flick is enough to move one image.
        if (Math.abs(offset) > 30) {
            emit("select-image", Math.min(Math.max(activeImageIndex - Math.sign(offset), 0), productImages.length - 1))
        }
    }
})

const mobileTrackStyle = computed(() => {
    const atEdge = (activeImageIndex === 0 && dragOffset.value > 0) || (activeImageIndex === productImages.length - 1 && dragOffset.value < 0)
    const offset = atEdge ? dragOffset.value * EDGE_RESISTANCE : dragOffset.value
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

        <!-- Small screens: swipe or drag between images; the counter and dots show position. -->
        <div class="relative -mx-4 sm:mx-0 lg:hidden">
            <div
                ref="mobileViewport"
                class="touch-pan-y overflow-hidden select-none sm:rounded-2xl [&_:is(a,img)]:[-webkit-user-drag:none]"
                @pointerdown="onPointerDown"
                @pointermove="onPointerMove"
                @pointerup="onPointerUp"
                @pointercancel="onPointerCancel"
                @click.capture="onClickCapture"
                @dragstart.prevent
            >
                <div
                    class="flex will-change-transform"
                    :class="dragging ? '' : 'transition-transform duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'"
                    :style="mobileTrackStyle"
                >
                    <div v-for="(image, index) in productImages" :key="image.id" class="w-full shrink-0" :aria-hidden="index === activeImageIndex ? undefined : 'true'">
                        <NuxtImage
                            :src="image.src"
                            :alt="imageAlt(index)"
                            width="800"
                            height="800"
                            sizes="xs:100vw sm:100vw md:50vw"
                            :loading="Math.abs(index - activeImageIndex) <= 1 ? 'eager' : 'lazy'"
                            :fetchpriority="index === 0 ? 'high' : 'auto'"
                            class="aspect-square w-full bg-white object-cover"
                        />
                    </div>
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
                :aria-label="$t('product.gallery.showImage', { number: index + 1 })"
                :aria-current="index === activeImageIndex"
                @click="emit('select-image', index)"
            ></button>
        </div>

        <!-- Large screens: thumbnail column and the selected image. -->
        <div class="hidden gap-4 lg:grid" :class="hasMany ? 'grid-cols-[4.5rem_minmax(0,1fr)]' : 'grid-cols-1'">
            <ul v-if="hasMany" class="grid max-h-[36rem] content-start gap-2 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" :aria-label="$t('product.gallery.images')">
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
                    <CarouselArrow direction="previous" class="left-3" :controls="mainImageId" :label="$t('product.gallery.previous')" @click="step(-1)" />
                    <CarouselArrow direction="next" class="right-3" :controls="mainImageId" :label="$t('product.gallery.next')" @click="step(1)" />
                </template>
            </div>
        </div>
    </div>
</template>
