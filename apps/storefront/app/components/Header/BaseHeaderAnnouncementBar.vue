<script setup lang="ts">
import { useResizeObserver } from "@vueuse/core"

import type { AnnouncementMessage } from "~/types/navigation"

const props = defineProps<{
    messages: AnnouncementMessage[]
}>()

const MARQUEE_GAP = 48
// Long messages scroll at a constant, readable speed, however long they are.
const MARQUEE_SPEED = 50
const MARQUEE_MIN_DURATION = 8
// Short messages stay this long; a scrolling one stays until it has scrolled through once.
const MIN_DISPLAY_MS = 7000

const currentIndex = ref<number>(0)
const textWrap = useTemplateRef<HTMLElement>("textWrap")
const text = useTemplateRef<HTMLElement>("text")
const textOverflows = ref<boolean>(false)
const marqueeDistance = ref<number>(0)
const marqueeDuration = ref<number>(0)

// A message's link is a storefront path written in English (opened in the page's language) or a full URL.
const NuxtLinkLocale = resolveComponent("NuxtLinkLocale")

const currentMessage = computed<AnnouncementMessage | null>(() => props.messages[currentIndex.value] ?? null)
const hasMultipleMessages = computed<boolean>(() => props.messages.length > 1)

// Rotation pauses while the pointer is over the bar or focus is in it, so a message can be read
// (and its link used) without it changing underneath. The two are tracked apart, so the pointer
// leaving does not restart rotation under keyboard focus.
const bar = useTemplateRef<HTMLElement>("bar")
const hovered = ref<boolean>(false)
const focusWithin = ref<boolean>(false)
const paused = computed<boolean>(() => hovered.value || focusWithin.value)

let rotationTimer: number | null = null
let measureFrame: number | null = null

watch(
    () => props.messages.length,
    (count) => {
        if (currentIndex.value >= count) {
            currentIndex.value = 0
        }
    }
)

function stopRotation(): void {
    if (rotationTimer !== null) {
        window.clearTimeout(rotationTimer)
        rotationTimer = null
    }
}

function syncRotation(): void {
    stopRotation()

    if (!hasMultipleMessages.value || paused.value) {
        return
    }

    const scrollMs = textOverflows.value ? marqueeDuration.value * 1000 : 0

    rotationTimer = window.setTimeout(() => {
        rotationTimer = null
        currentIndex.value = (currentIndex.value + 1) % props.messages.length
        syncRotation()
    }, Math.max(MIN_DISPLAY_MS, scrollMs))
}

function measureTextOverflow(): void {
    if (!textWrap.value || !text.value) {
        return
    }

    const distance = text.value.scrollWidth + MARQUEE_GAP
    const overflows = text.value.scrollWidth - textWrap.value.clientWidth > 1
    const duration = Math.max(distance / MARQUEE_SPEED, MARQUEE_MIN_DURATION)
    const scrollChanged = overflows !== textOverflows.value || (overflows && duration !== marqueeDuration.value)

    textOverflows.value = overflows
    marqueeDistance.value = distance
    marqueeDuration.value = duration

    // The display time depends on the scroll length, so restart the timer when that changes.
    if (scrollChanged) {
        syncRotation()
    }
}

// Measured in the next frame so the marquee class it toggles does not resize the observed elements mid-callback.
function scheduleMeasure(): void {
    if (measureFrame !== null) {
        window.cancelAnimationFrame(measureFrame)
    }

    measureFrame = window.requestAnimationFrame(() => {
        measureFrame = null
        measureTextOverflow()
    })
}

// Re-observes the new text elements when the message changes, which also triggers a measurement.
useResizeObserver([textWrap, text], scheduleMeasure)

watch([hasMultipleMessages, paused], syncRotation)

function onFocusOut(event: FocusEvent): void {
    if (!(event.relatedTarget instanceof Node) || !bar.value?.contains(event.relatedTarget)) {
        focusWithin.value = false
    }
}

onMounted(() => {
    syncRotation()
    scheduleMeasure()
})

onBeforeUnmount(() => {
    stopRotation()

    if (measureFrame !== null) {
        window.cancelAnimationFrame(measureFrame)
    }
})
</script>

<template>
    <div
        v-if="currentMessage"
        ref="bar"
        class="fixed inset-x-0 top-0 z-50 h-10 border-b border-white/10 bg-linear-to-r from-slate-900 via-slate-800 to-slate-700 text-white"
        role="region"
        :aria-label="$t('header.announcements')"
        @mouseenter="hovered = true"
        @mouseleave="hovered = false"
        @focusin="focusWithin = true"
        @focusout="onFocusOut"
    >
        <div class="mx-auto flex h-full w-full max-w-7xl items-center px-3 sm:px-4">
            <div class="relative h-full min-w-0 flex-1 overflow-hidden text-center">
                <Transition name="announcement-slide">
                    <component
                        :is="currentMessage.link_url ? NuxtLinkLocale : 'div'"
                        :key="currentMessage.id"
                        :to="currentMessage.link_url || undefined"
                        class="absolute inset-0 flex min-w-0 items-center justify-center overflow-hidden"
                    >
                        <p ref="textWrap" class="max-w-full overflow-hidden">
                            <span
                                class="announcement-message-track inline-flex whitespace-nowrap"
                                :class="[textOverflows ? 'announcement-message-text--marquee' : '']"
                                :style="{
                                    '--announcement-marquee-distance': `${marqueeDistance}px`,
                                    '--announcement-marquee-duration': `${marqueeDuration}s`
                                }"
                            >
                                <span
                                    ref="text"
                                    class="announcement-message-text text-label-xs tracking-label-tight inline-block font-semibold whitespace-nowrap text-slate-100 uppercase"
                                    :class="currentMessage.link_url ? 'transition hover:text-white hover:underline' : ''"
                                >
                                    {{ currentMessage.message }}
                                </span>
                                <span
                                    v-if="textOverflows"
                                    class="announcement-message-text text-label-xs tracking-label-tight ml-12 inline-block font-semibold whitespace-nowrap text-slate-100 uppercase"
                                    :class="currentMessage.link_url ? 'transition hover:text-white hover:underline' : ''"
                                    aria-hidden="true"
                                >
                                    {{ currentMessage.message }}
                                </span>
                            </span>
                        </p>
                    </component>
                </Transition>
            </div>
        </div>
    </div>
</template>

<style scoped>
.announcement-message-text {
    --announcement-marquee-distance: 0px;
    --announcement-marquee-duration: 6s;
}

.announcement-message-text--marquee {
    animation: announcement-message-scroll var(--announcement-marquee-duration, 4s) linear infinite;
    will-change: transform;
}

.announcement-slide-enter-active,
.announcement-slide-leave-active {
    transition:
        opacity 220ms ease,
        transform 220ms ease;
}

.announcement-slide-enter-from {
    opacity: 0;
    transform: translateX(1.25rem);
}

.announcement-slide-leave-to {
    opacity: 0;
    transform: translateX(-1.25rem);
}

@keyframes announcement-message-scroll {
    from {
        transform: translateX(0);
    }

    to {
        transform: translateX(calc(var(--announcement-marquee-distance, 0px) * -1));
    }
}

@media (prefers-reduced-motion: reduce) {
    .announcement-message-text--marquee {
        animation: none;
        transform: translateX(0);
    }

    .announcement-slide-enter-active,
    .announcement-slide-leave-active {
        transition: none;
    }
}
</style>
