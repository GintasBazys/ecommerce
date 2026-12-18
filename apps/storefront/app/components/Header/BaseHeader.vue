<script setup lang="ts">
import BaseHeaderActions from "./BaseHeaderActions.vue"
import BaseHeaderAnnouncementBar from "./BaseHeaderAnnouncementBar.vue"
import BaseHeaderCatalogMenu from "./BaseHeaderCatalogMenu.vue"
import BaseHeaderSearchBar from "./BaseHeaderSearchBar.vue"
import LanguageSwitcher from "./LanguageSwitcher.vue"

import type { AnnouncementBarResponse, AnnouncementMessage, LocationItem } from "~/types/navigation"

import { allProductsPath } from "~/utils/consts"
import { countryName } from "~/utils/countryName"

const { $api } = useNuxtApp()

const { t } = useI18n()

const LazyHeaderSearchDialog = defineAsyncComponent(() => import("~/components/Header/BaseHeaderSearchDialog.vue"))
const LazyHeaderCountryDialog = defineAsyncComponent(() => import("~/components/Header/BaseHeaderCountryDialog.vue"))
const LazyHeaderMobileDrawer = defineAsyncComponent(() => import("~/components/Header/BaseHeaderMobileDrawer.vue"))

const ANNOUNCEMENT_BAR_HEIGHT = 40
// Two rows on every breakpoint: 56 + 64 px on mobile (logo/actions, search) and 64 + 56 px on desktop (logo/search/actions, navigation).
const headerHeight = 120

const drawer = ref<boolean>(false)
const searchDialog = ref<boolean>(false)
const countryDialog = ref<boolean>(false)
const catalogMenuOpen = ref<boolean>(false)
const selectionLoading = ref<boolean>(false)

const route = useRoute()

const { data: announcementBarData } = await useAsyncData<AnnouncementBarResponse>(
    "announcement-bar-messages",
    () => $api("/api/announcement-bar/messages"),
    {
        default: () => ({
            announcement_messages: []
        })
    }
)

const regionStore = useRegionStore()
const { isAuthenticated } = storeToRefs(useCustomerStore())
const { itemCount } = storeToRefs(useCartStore())
const { itemCount: wishlistCount } = storeToRefs(useWishlistStore())
const { categories } = storeToRefs(useProductStore())
const { availableCountries, selectedCountryCode } = storeToRefs(regionStore)

const announcementMessages = computed<AnnouncementMessage[]>(() => announcementBarData.value?.announcement_messages || [])
const topOffset = computed<number>(() => (announcementMessages.value.length ? ANNOUNCEMENT_BAR_HEIGHT : 0))
const headerOffset = computed<number>(() => topOffset.value + headerHeight)

useHead(() => ({
    style: [
        {
            key: "site-header-offset-css",
            textContent: `:root{--site-header-offset:${headerOffset.value}px}`
        }
    ]
}))

const locationItems = computed<LocationItem[]>(() =>
    availableCountries.value.map((country) => ({
        title: countryName(country.iso_2, country.display_name),
        value: country.iso_2
    }))
)

const locationValue = computed<string>(() => selectedCountryCode.value ?? "")
const selectedCountryLabel = computed<string>(
    () => locationItems.value.find((item) => item.value === locationValue.value)?.title || t("header.chooseCountry")
)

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

onBeforeUnmount(() => {
    if (import.meta.client) {
        document.documentElement.style.removeProperty("--site-header-offset")
    }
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

function closeDrawer(): void {
    drawer.value = false
}
</script>

<template>
    <header class="relative z-50">
        <BaseHeaderAnnouncementBar v-if="announcementMessages.length" :messages="announcementMessages" />

        <div class="shadow-panel fixed inset-x-0 z-40 border-b border-slate-200 bg-white" :style="{ top: `${topOffset}px` }">
            <div
                class="mx-auto grid w-full max-w-7xl grid-cols-[auto_1fr] grid-rows-[3.5rem_4rem] items-center gap-x-3 px-3 sm:px-4 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:grid-rows-[4rem] lg:gap-x-8"
            >
                <NuxtLinkLocale to="/" class="inline-flex shrink-0 items-center">
                    <img :src="'/images/logo.svg'" alt="Medusa Commerce" width="640" height="144" class="block h-8 w-auto sm:h-9" />
                </NuxtLinkLocale>

                <div class="col-span-2 row-start-2 self-start pt-1 lg:col-span-1 lg:pt-0 lg:col-start-2 lg:row-start-1 lg:self-center">
                    <BaseHeaderSearchBar
                        class="hidden lg:block"
                    />
                    <button
                        type="button"
                        class="flex h-11 w-full items-center gap-3 rounded-full border-2 border-slate-200 bg-white px-4 text-left text-base text-ink-subtle shadow-sm transition hover:border-slate-300 focus-visible:border-accent-500 focus-visible:outline-hidden lg:hidden"
                        aria-haspopup="dialog"
                        @click="openSearchDialog"
                    >
                        <svg viewBox="0 0 24 24" fill="none" class="h-5 w-5 shrink-0 text-ink-secondary" stroke="currentColor" stroke-width="2" aria-hidden="true">
                            <circle cx="11" cy="11" r="7" />
                            <path d="m20 20-3.5-3.5" stroke-linecap="round" />
                        </svg>
                        <span class="truncate">{{ $t("search.openLabel") }}</span>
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

                    <nav class="flex items-center gap-5" :aria-label="$t('header.mainNavigation')">
                        <NuxtLinkLocale class="text-sm font-semibold text-ink-secondary transition hover:text-accent-900" :to="allProductsPath()">
                            {{ $t("nav.allProducts") }}
                        </NuxtLinkLocale>
                        <NuxtLinkLocale class="text-sm font-semibold text-danger-600 transition hover:text-danger-700" to="/special-offers">
                            {{ $t("nav.specialOffers") }}
                        </NuxtLinkLocale>
                        <NuxtLinkLocale class="text-sm font-semibold text-ink-secondary transition hover:text-accent-900" to="/blog">
                            {{ $t("nav.blog") }}
                        </NuxtLinkLocale>
                    </nav>

                    <div class="ml-auto flex items-center gap-4 text-sm">
                        <NuxtLinkLocale class="hidden text-ink-muted transition hover:text-accent-900 xl:inline" to="/shipping">{{ $t("nav.delivery") }}</NuxtLinkLocale>
                        <NuxtLinkLocale class="hidden text-ink-muted transition hover:text-accent-900 xl:inline" to="/returns">{{ $t("nav.returns") }}</NuxtLinkLocale>
                        <NuxtLinkLocale class="hidden text-ink-muted transition hover:text-accent-900 xl:inline" to="/contact">{{ $t("nav.contact") }}</NuxtLinkLocale>
                        <button
                            type="button"
                            class="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 text-ink-secondary transition hover:text-accent-900 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                            aria-haspopup="dialog"
                            :disabled="selectionLoading"
                            @click="countryDialog = true"
                        >
                            <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4 text-ink-subtle" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                                <path
                                    d="M10 18c3.866-3.588 5.8-6.422 5.8-8.5A5.8 5.8 0 1 0 4.2 9.5C4.2 11.578 6.134 14.412 10 18Z"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                />
                                <circle cx="10" cy="9" r="2" />
                            </svg>
                            <span class="whitespace-nowrap text-ink-subtle">{{ $t("header.shipTo") }}</span>
                            <span class="font-semibold whitespace-nowrap underline decoration-slate-300 underline-offset-4">{{ selectedCountryLabel }}</span>
                        </button>
                        <LanguageSwitcher />
                    </div>
                </div>
            </div>
        </div>

        <LazyHeaderMobileDrawer
            v-if="drawer"
            :top-offset="topOffset"
            :header-height="headerHeight"
            :categories="categories"
            :location-items="locationItems"
            :location-value="locationValue"
            :selection-loading="selectionLoading"
            :is-signed-in="isAuthenticated"
            :wishlist-count="wishlistCount"
            @close="closeDrawer"
            @update-location="updateLocation"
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
            @close="closeSearchDialog"
        />
    </header>
</template>

