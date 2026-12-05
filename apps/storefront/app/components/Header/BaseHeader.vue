<script setup lang="ts">
import BaseHeaderActions from "./BaseHeaderActions.vue"
import BaseHeaderCatalogMenu from "./BaseHeaderCatalogMenu.vue"
import BaseHeaderSearchBar from "./BaseHeaderSearchBar.vue"
import LanguageSelect from "./LanguageSelect.vue"

import type { AnnouncementBarResponse, AnnouncementMessage, LocationItem } from "~/types/navigation"

import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"
import { localizePath, normalizeLocale } from "~/utils/locale"

const LazyHeaderSearchDialog = defineAsyncComponent(() => import("~/components/Header/BaseHeaderSearchDialog.vue"))
const LazyHeaderCountryDialog = defineAsyncComponent(() => import("~/components/Header/BaseHeaderCountryDialog.vue"))
const LazyHeaderMobileDrawer = defineAsyncComponent(() => import("~/components/Header/BaseHeaderMobileDrawer.vue"))

const drawer = ref<boolean>(false)
const searchDialog = ref<boolean>(false)
const countryDialog = ref<boolean>(false)
const catalogMenuOpen = ref<boolean>(false)
const selectionLoading = ref<boolean>(false)
const languageSelectionLoading = ref<boolean>(false)
const currentAnnouncementIndex = ref<number>(0)
const announcementTextWrap = useTemplateRef<HTMLElement>("announcementTextWrap")
const announcementText = useTemplateRef<HTMLElement>("announcementText")
const announcementTextOverflows = ref<boolean>(false)
const announcementMarqueeDistance = ref<number>(0)
const announcementMarqueeDuration = ref<number>(0)

const route = useRoute()

const { data: announcementBarData } = await useAsyncData<AnnouncementBarResponse>(
    "announcement-bar-messages",
    () => $fetch("/api/announcement-bar/messages"),
    {
        default: () => ({
            announcement_messages: []
        })
    }
)

const regionStore = useRegionStore()
const localeStore = useLocaleStore()
const { localizedPath } = useLocalizedPath()
const { isAuthenticated } = storeToRefs(useCustomerStore())
const { itemCount } = storeToRefs(useCartStore())
const { itemCount: wishlistCount } = storeToRefs(useWishlistStore())
const { categories } = storeToRefs(useProductStore())
const { regionStoreId, availableCountries, selectedCountryCode, status: regionStatus } = storeToRefs(regionStore)
const { currentLocale, languageItems, languageLabel } = storeToRefs(localeStore)

const announcementMessages = computed<AnnouncementMessage[]>(() => announcementBarData.value?.announcement_messages || [])
const currentAnnouncement = computed<AnnouncementMessage | null>(() => announcementMessages.value[currentAnnouncementIndex.value] || null)
const hasMultipleAnnouncements = computed<boolean>(() => announcementMessages.value.length > 1)
const announcementBarVisible = computed<boolean>(() => announcementMessages.value.length > 0)
const topOffset = computed<number>(() => (announcementBarVisible.value ? 40 : 0))
// Two rows on every breakpoint: 56 + 64 px on mobile (logo/actions, search) and 64 + 56 px on desktop (logo/search/actions, navigation).
const headerHeight = 120
const headerOffset = computed<number>(() => (announcementBarVisible.value ? headerHeight + 40 : headerHeight))
const regionId = computed<string>(() => regionStoreId.value ?? "")

useHead(() => ({
    style: [
        {
            key: "site-header-offset-css",
            textContent: `:root{--site-header-offset:${headerOffset.value}px}`
        }
    ]
}))

let announcementRotationTimer: number | null = null
let announcementResizeObserver: ResizeObserver | null = null
let announcementMeasureFrame: number | null = null
const announcementMarqueeGap = 48
// Long messages scroll at a constant, readable speed, however long they are.
const announcementMarqueeSpeed = 50
const announcementMarqueeMinDuration = 8
// Short messages stay this long; a scrolling one stays until it has scrolled through once.
const announcementMinDisplayMs = 7000

const locationItems = computed<LocationItem[]>(() =>
    availableCountries.value.map((country) => ({
        title: country.display_name || country.iso_2.toUpperCase(),
        value: country.iso_2
    }))
)

const locationValue = computed<string>(() => selectedCountryCode.value ?? "")
const selectedCountryLabel = computed<string>(
    () => locationItems.value.find((item) => item.value === locationValue.value)?.title || "Choose country"
)
const languageValue = computed<string>(() => currentLocale.value)

watch(
    () => route.fullPath,
    () => {
        drawer.value = false
        searchDialog.value = false
        catalogMenuOpen.value = false
    }
)

watch(
    headerOffset,
    (value) => {
        if (!import.meta.client) {
            return
        }

        document.documentElement.style.setProperty("--site-header-offset", `${value}px`)
    },
    { immediate: true }
)

watch(
    announcementMessages,
    (messages) => {
        if (!messages.length) {
            currentAnnouncementIndex.value = 0
            return
        }

        if (currentAnnouncementIndex.value >= messages.length) {
            currentAnnouncementIndex.value = 0
        }
    },
    { immediate: true }
)

onBeforeUnmount(() => {
    if (!import.meta.client) {
        return
    }

    stopAnnouncementRotation()
    cancelAnnouncementTextMeasure()
    announcementResizeObserver?.disconnect()
    document.documentElement.style.removeProperty("--site-header-offset")
})

onMounted(() => {
    syncAnnouncementRotation()
    scheduleAnnouncementTextMeasure()

    announcementResizeObserver = new ResizeObserver(() => {
        scheduleAnnouncementTextMeasure()
    })

    observeAnnouncementTextElements()
})

watch([announcementBarVisible, hasMultipleAnnouncements], () => {
    if (!import.meta.client) {
        return
    }

    syncAnnouncementRotation()

    if (announcementBarVisible.value) {
        scheduleAnnouncementTextMeasure()
        return
    }

    cancelAnnouncementTextMeasure()
    resetAnnouncementTextOverflow()
})

watch(currentAnnouncement, async () => {
    await nextTick()
    observeAnnouncementTextElements()
    scheduleAnnouncementTextMeasure()
})

function openSearchDialog(): void {
    searchDialog.value = true
}

function closeSearchDialog(): void {
    searchDialog.value = false
}

function closeTransientHeaderUi(): void {
    drawer.value = false
    searchDialog.value = false
    countryDialog.value = false
}

function reloadToPath(path: string): void {
    closeTransientHeaderUi()

    if (import.meta.client) {
        window.location.assign(path)
        return
    }

    reloadNuxtApp({ path })
}

async function updateLocation(value: string): Promise<void> {
    if (!value || value === selectedCountryCode.value) {
        return
    }

    selectionLoading.value = true

    try {
        regionStore.setCountry(value)
        reloadToPath(route.fullPath)
    } finally {
        selectionLoading.value = false
    }
}

async function updateLanguage(value: string): Promise<void> {
    const locale = normalizeLocale(value)
    if (!locale || locale === currentLocale.value) {
        return
    }

    languageSelectionLoading.value = true

    try {
        localeStore.setLocale(locale)
        reloadToPath(localizePath(route.fullPath, locale))
    } finally {
        languageSelectionLoading.value = false
    }
}

function closeDrawer(): void {
    drawer.value = false
}

function showNextAnnouncement(): void {
    if (!announcementMessages.value.length) {
        return
    }

    currentAnnouncementIndex.value = (currentAnnouncementIndex.value + 1) % announcementMessages.value.length
}

function stopAnnouncementRotation(): void {
    if (announcementRotationTimer !== null) {
        window.clearTimeout(announcementRotationTimer)
        announcementRotationTimer = null
    }
}

function cancelAnnouncementTextMeasure(): void {
    if (announcementMeasureFrame !== null) {
        window.cancelAnimationFrame(announcementMeasureFrame)
        announcementMeasureFrame = null
    }
}

function resetAnnouncementTextOverflow(): void {
    announcementTextOverflows.value = false
    announcementMarqueeDistance.value = 0
    announcementMarqueeDuration.value = 0
}

function scheduleAnnouncementTextMeasure(): void {
    if (!import.meta.client) {
        return
    }

    cancelAnnouncementTextMeasure()

    announcementMeasureFrame = window.requestAnimationFrame(() => {
        announcementMeasureFrame = null
        syncAnnouncementTextOverflow()
    })
}

function syncAnnouncementRotation(): void {
    stopAnnouncementRotation()

    if (!announcementBarVisible.value || !hasMultipleAnnouncements.value) {
        return
    }

    const scrollMs = announcementTextOverflows.value ? announcementMarqueeDuration.value * 1000 : 0

    announcementRotationTimer = window.setTimeout(() => {
        announcementRotationTimer = null
        showNextAnnouncement()
        syncAnnouncementRotation()
    }, Math.max(announcementMinDisplayMs, scrollMs))
}

function syncAnnouncementTextOverflow(): void {
    if (!import.meta.client || !announcementBarVisible.value || !announcementTextWrap.value || !announcementText.value) {
        resetAnnouncementTextOverflow()
        return
    }

    const overflowDistance = announcementText.value.scrollWidth - announcementTextWrap.value.clientWidth
    const marqueeDistance = Math.max(announcementText.value.scrollWidth + announcementMarqueeGap, 0)

    const overflows = overflowDistance > 1
    const duration = Math.max(marqueeDistance / announcementMarqueeSpeed, announcementMarqueeMinDuration)
    const scrollChanged = overflows !== announcementTextOverflows.value || (overflows && duration !== announcementMarqueeDuration.value)

    announcementTextOverflows.value = overflows
    announcementMarqueeDistance.value = marqueeDistance
    announcementMarqueeDuration.value = duration

    // The display time depends on the scroll length, so restart the timer when that changes.
    if (scrollChanged) {
        syncAnnouncementRotation()
    }
}

function observeAnnouncementTextElements(): void {
    if (!import.meta.client || !announcementResizeObserver) {
        return
    }

    announcementResizeObserver.disconnect()

    if (announcementTextWrap.value) {
        announcementResizeObserver.observe(announcementTextWrap.value)
    }

    if (announcementText.value) {
        announcementResizeObserver.observe(announcementText.value)
    }
}
</script>

<template>
    <header class="relative z-50">
        <div
            v-if="announcementBarVisible && currentAnnouncement"
            class="fixed inset-x-0 top-0 z-50 h-10 border-b border-white/10 bg-linear-to-r from-slate-900 via-slate-800 to-slate-700 text-white"
        >
            <div class="mx-auto flex h-full w-full max-w-7xl items-center px-3 sm:px-4">
                <div class="relative h-full min-w-0 flex-1 overflow-hidden text-center">
                    <Transition name="announcement-slide">
                        <component
                            :is="currentAnnouncement.link_url ? 'a' : 'div'"
                            :key="currentAnnouncement.id"
                            :href="currentAnnouncement.link_url || undefined"
                            class="absolute inset-0 flex min-w-0 items-center justify-center overflow-hidden"
                        >
                            <p ref="announcementTextWrap" class="max-w-full overflow-hidden" aria-live="polite">
                                <span
                                    class="announcement-message-track inline-flex whitespace-nowrap"
                                    :class="[announcementTextOverflows ? 'announcement-message-text--marquee' : '']"
                                    :style="{
                                        '--announcement-marquee-distance': `${announcementMarqueeDistance}px`,
                                        '--announcement-marquee-duration': `${announcementMarqueeDuration}s`
                                    }"
                                >
                                    <span
                                        ref="announcementText"
                                        class="announcement-message-text text-label-xs tracking-label-tight inline-block font-semibold whitespace-nowrap text-slate-100 uppercase"
                                        :class="currentAnnouncement.link_url ? 'transition hover:text-white hover:underline' : ''"
                                    >
                                        {{ currentAnnouncement.message }}
                                    </span>
                                    <span
                                        v-if="announcementTextOverflows"
                                        class="announcement-message-text text-label-xs tracking-label-tight ml-12 inline-block font-semibold whitespace-nowrap text-slate-100 uppercase"
                                        :class="currentAnnouncement.link_url ? 'transition hover:text-white hover:underline' : ''"
                                        aria-hidden="true"
                                    >
                                        {{ currentAnnouncement.message }}
                                    </span>
                                </span>
                            </p>
                        </component>
                    </Transition>
                </div>
            </div>
        </div>

        <div class="shadow-panel fixed inset-x-0 z-40 border-b border-slate-200 bg-white" :style="{ top: `${topOffset}px` }">
            <div
                class="mx-auto grid w-full max-w-7xl grid-cols-[auto_1fr] grid-rows-[3.5rem_4rem] items-center gap-x-3 px-3 sm:px-4 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:grid-rows-[4rem] lg:gap-x-8"
            >
                <NuxtLink :to="localizedPath('/')" class="inline-flex shrink-0 items-center">
                    <img :src="'/images/logo.svg'" alt="Medusa Commerce" width="640" height="144" class="block h-8 w-auto sm:h-9" />
                </NuxtLink>

                <div class="col-span-2 row-start-2 self-start pt-1 lg:col-span-1 lg:pt-0 lg:col-start-2 lg:row-start-1 lg:self-center">
                    <BaseHeaderSearchBar
                        class="hidden lg:block"
                        :region-id="regionId"
                        :selected-country-code="selectedCountryCode ?? ''"
                        :region-ready="regionStatus === 'ready'"
                    />
                    <button
                        type="button"
                        class="flex h-11 w-full items-center gap-3 rounded-full border-2 border-slate-200 bg-white px-4 text-left text-base text-slate-500 shadow-sm transition hover:border-slate-300 focus-visible:border-amber-500 focus-visible:outline-hidden lg:hidden"
                        @click="openSearchDialog"
                    >
                        <svg viewBox="0 0 24 24" fill="none" class="h-5 w-5 shrink-0 text-slate-700" stroke="currentColor" stroke-width="2" aria-hidden="true">
                            <circle cx="11" cy="11" r="7" />
                            <path d="m20 20-3.5-3.5" stroke-linecap="round" />
                        </svg>
                        <span class="truncate">Search products…</span>
                    </button>
                </div>

                <BaseHeaderActions
                    class="col-start-2 row-start-1 justify-self-end lg:col-start-3"
                    :item-count="itemCount"
                    :wishlist-count="wishlistCount"
                    :is-authenticated="isAuthenticated"
                    @menu="drawer = true"
                />
            </div>

            <div class="hidden h-14 border-t border-slate-100 lg:block">
                <div class="mx-auto flex h-full w-full max-w-7xl items-center gap-6 px-4">
                    <BaseHeaderCatalogMenu v-model:open="catalogMenuOpen" :categories="categories" />

                    <nav class="flex items-center gap-5" aria-label="Main navigation">
                        <NuxtLink class="text-sm font-semibold text-slate-700 transition hover:text-amber-900" :to="localizedPath(ALL_PRODUCTS_URL_HANDLE)">
                            All products
                        </NuxtLink>
                        <NuxtLink class="text-sm font-semibold text-rose-600 transition hover:text-rose-700" :to="localizedPath('/special-offers')">
                            Special offers
                        </NuxtLink>
                        <NuxtLink class="text-sm font-semibold text-slate-700 transition hover:text-amber-900" :to="localizedPath('/blog')">
                            Blog
                        </NuxtLink>
                    </nav>

                    <div class="ml-auto flex items-center gap-4 text-sm">
                        <NuxtLink class="hidden text-slate-600 transition hover:text-amber-900 xl:inline" :to="localizedPath('/shipping')">Delivery</NuxtLink>
                        <NuxtLink class="hidden text-slate-600 transition hover:text-amber-900 xl:inline" :to="localizedPath('/returns')">Returns</NuxtLink>
                        <NuxtLink class="hidden text-slate-600 transition hover:text-amber-900 xl:inline" :to="localizedPath('/contact')">Contact</NuxtLink>
                        <button
                            type="button"
                            class="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 text-slate-700 transition hover:text-amber-900 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden"
                            aria-haspopup="dialog"
                            :disabled="selectionLoading"
                            @click="countryDialog = true"
                        >
                            <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4 text-slate-500" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                                <path
                                    d="M10 18c3.866-3.588 5.8-6.422 5.8-8.5A5.8 5.8 0 1 0 4.2 9.5C4.2 11.578 6.134 14.412 10 18Z"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                />
                                <circle cx="10" cy="9" r="2" />
                            </svg>
                            <span class="whitespace-nowrap text-slate-500">Ship to</span>
                            <span class="font-semibold whitespace-nowrap underline decoration-slate-300 underline-offset-4">{{ selectedCountryLabel }}</span>
                        </button>
                        <LanguageSelect
                            :language-items="languageItems"
                            :language-value="languageValue"
                            :language-label="languageLabel"
                            :disabled="languageSelectionLoading"
                            @update-language="updateLanguage"
                        />
                    </div>
                </div>
            </div>
        </div>

        <LazyHeaderMobileDrawer
            v-if="drawer"
            :open="drawer"
            :top-offset="topOffset"
            :header-height="headerHeight"
            :categories="categories"
            :location-items="locationItems"
            :location-value="locationValue"
            :language-items="languageItems"
            :language-value="languageValue"
            :language-label="languageLabel"
            :selection-loading="selectionLoading"
            :language-selection-loading="languageSelectionLoading"
            :is-signed-in="isAuthenticated"
            :wishlist-count="wishlistCount"
            @close="closeDrawer"
            @update-location="updateLocation"
            @update-language="updateLanguage"
        />

        <LazyHeaderCountryDialog
            v-if="countryDialog"
            :open="countryDialog"
            :countries="locationItems"
            :selected-country="locationValue"
            :saving="selectionLoading"
            @close="countryDialog = false"
            @save="updateLocation"
        />

        <LazyHeaderSearchDialog
            v-if="searchDialog"
            :open="searchDialog"
            :region-id="regionId"
            :selected-country-code="selectedCountryCode ?? ''"
            :region-ready="regionStatus === 'ready'"
            @close="closeSearchDialog"
        />
    </header>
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
