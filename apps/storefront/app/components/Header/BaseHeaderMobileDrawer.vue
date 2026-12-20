<script setup lang="ts">
import type { LocationItem, NavigationCategory } from "~/types/navigation"

import LanguageSwitcher from "~/components/Header/LanguageSwitcher.vue"
import BaseBadge from "~/components/Shared/BaseBadge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseSelect from "~/components/Shared/BaseSelect.vue"
import { useBodyScrollLock } from "~/composables/shared/useBodyScrollLock"
import { useFocusTrap } from "~/composables/shared/useFocusTrap"
import { getChildCategories, getTopLevelCategories } from "~/utils/categories"
import { allProductsPath, categoryPagePath } from "~/utils/consts"
import { formatBadgeCount } from "~/utils/formatBadgeCount"

const props = defineProps<{
    topOffset: number
    headerHeight: number
    categories: NavigationCategory[]
    locationItems: LocationItem[]
    locationValue: string
    selectionLoading: boolean
    isSignedIn: boolean
    wishlistCount: number
}>()

const emit = defineEmits<{
    close: []
    "update-location": [value: string]
}>()

const locationModel = computed<string>({
    get: () => props.locationValue,
    set: (value) => emit("update-location", value)
})
const drawerRef = useTemplateRef<HTMLElement>("drawerRef")

// Top-level categories, each followed by its subcategories, which are indented under it. Two levels, as on
// the desktop catalog menu.
const categoryEntries = computed<{ category: NavigationCategory; isChild: boolean }[]>(() =>
    getTopLevelCategories(props.categories).flatMap((category) => [
        { category, isChild: false },
        ...getChildCategories(props.categories, category.id).map((child) => ({ category: child, isChild: true }))
    ])
)

const primaryLinkClass =
    "shadow-card block rounded-2xl border border-transparent bg-white/70 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-accent-200 hover:bg-white"

const drawerTitleId = "mobile-navigation-title"
const drawerDescriptionId = "mobile-navigation-description"

// The header mounts the menu only while it is open; focus returns to the menu button when it unmounts.
const isOpen = shallowRef<boolean>(true)

useFocusTrap(drawerRef, isOpen, closeDrawer)
useBodyScrollLock(isOpen)

function closeDrawer(): void {
    emit("close")
}
</script>

<template>
    <!-- Pointer-only backdrop: keyboard users close the menu with Escape or its close button. -->
    <div class="fixed inset-0 z-60 bg-slate-950/55" @click="closeDrawer"></div>

    <div>
        <aside
            ref="drawerRef"
            class="shadow-elevated fixed right-0 bottom-0 z-65 w-72 overflow-hidden border-l border-white/60 bg-linear-to-b from-slate-50 to-slate-100 sm:w-80"
            :style="{ top: `${topOffset + headerHeight}px` }"
            role="dialog"
            aria-modal="true"
            :aria-labelledby="drawerTitleId"
            :aria-describedby="drawerDescriptionId"
            tabindex="-1"
        >
            <div class="flex h-full min-h-0 flex-col">
                <div class="shrink-0 px-4 pt-4 pb-4">
                    <div class="via-accent-500/45 mb-4 h-px w-full bg-linear-to-r from-slate-400/0 to-slate-400/0"></div>

                    <div class="flex items-center justify-between gap-3">
                        <div>
                            <BaseBadge as="p">{{ $t("header.navigation") }}</BaseBadge>
                            <h2 :id="drawerTitleId" class="text-ink-primary mt-3 text-lg font-semibold tracking-tight">{{ $t("header.menu") }}</h2>
                            <p :id="drawerDescriptionId" class="sr-only">{{ $t("header.menuDescription") }}</p>
                        </div>

                        <BaseButton
                            type="button"
                            class="shadow-card text-ink-secondary hover:border-accent-200 hover:text-accent-900 focus-visible:ring-focus inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-slate-300/50 bg-linear-to-b from-white to-slate-50 transition focus-visible:ring-2 focus-visible:outline-hidden"
                            @click="closeDrawer"
                        >
                            <span class="sr-only">{{ $t("header.closeMenu") }}</span>
                            <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4" aria-hidden="true">
                                <path
                                    d="M5.22 5.22a.75.75 0 0 1 1.06 0L10 8.94l3.72-3.72a.75.75 0 1 1 1.06 1.06L11.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06L10 11.06l-3.72 3.72a.75.75 0 1 1-1.06-1.06L8.94 10 5.22 6.28a.75.75 0 0 1 0-1.06Z"
                                />
                            </svg>
                        </BaseButton>
                    </div>
                </div>

                <div class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pb-6">
                    <label class="ui-drawer-panel mt-1 block">
                        <span class="ui-drawer-panel-label">{{ $t("header.country") }}</span>

                        <BaseSelect
                            v-model="locationModel"
                            class="rounded-xl"
                            :options="locationItems"
                            option-label-key="title"
                            :disabled="selectionLoading"
                        />
                    </label>

                    <LanguageSwitcher variant="panel" class="ui-drawer-panel mt-3" @navigate="closeDrawer" />

                    <nav class="mt-5 grid gap-6" :aria-label="$t('header.mobileLinks')">
                        <div class="grid gap-2">
                            <NuxtLinkLocale :class="primaryLinkClass" :to="allProductsPath()" @click="closeDrawer">{{ $t("nav.allProducts") }}</NuxtLinkLocale>

                            <!-- Highlighted like the desktop header's Special offers link. -->
                            <NuxtLinkLocale
                                class="shadow-card border-danger-200 bg-danger-50 text-danger-700 hover:border-danger-300 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold transition hover:bg-white"
                                to="/special-offers"
                                @click="closeDrawer"
                            >
                                {{ $t("nav.specialOffers") }}
                                <span class="bg-danger-600 rounded-full px-2 py-0.5 text-xs font-bold text-white" aria-hidden="true"
                                >{{ $t("header.sale") }}</span
                                >
                            </NuxtLinkLocale>
                        </div>

                        <section v-if="categories.length" aria-labelledby="mobile-navigation-categories">
                            <h3
                                id="mobile-navigation-categories"
                                class="text-label-xs tracking-label text-ink-subtle mb-2 px-1 font-semibold uppercase"
                            >
                                {{ $t("nav.categories") }}
                            </h3>
                            <ul
                                class="shadow-card divide-y divide-slate-100 overflow-hidden rounded-2xl border border-white/80 bg-white/70"
                            >
                                <li v-for="{ category, isChild } in categoryEntries" :key="category.id">
                                    <NuxtLinkLocale
                                        class="hover:text-accent-900 flex min-h-11 items-center justify-between gap-3 py-3 pr-4 text-sm transition hover:bg-white"
                                        :class="isChild ? 'text-ink-muted pl-8' : 'pl-4 font-medium text-slate-700'"
                                        :to="categoryPagePath(category.handle)"
                                        @click="closeDrawer"
                                    >
                                        {{ category.name }}
                                        <svg
                                            viewBox="0 0 20 20"
                                            fill="currentColor"
                                            class="text-ink-subtle h-4 w-4 shrink-0"
                                            aria-hidden="true"
                                        >
                                            <path
                                                fill-rule="evenodd"
                                                d="M7.21 14.77a.75.75 0 0 1 .02-1.06L11.17 10 7.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02Z"
                                                clip-rule="evenodd"
                                            />
                                        </svg>
                                    </NuxtLinkLocale>
                                </li>
                            </ul>
                        </section>

                        <section aria-labelledby="mobile-navigation-account">
                            <h3
                                id="mobile-navigation-account"
                                class="text-label-xs tracking-label text-ink-subtle mb-2 px-1 font-semibold uppercase"
                            >
                                {{ $t("nav.account") }}
                            </h3>
                            <div class="grid gap-2">
                                <NuxtLinkLocale v-if="isSignedIn" :class="primaryLinkClass" to="/account/wishlist" @click="closeDrawer">
                                    {{ $t("nav.wishlist") }}<span v-if="wishlistCount"> ({{ formatBadgeCount(wishlistCount) }})</span>
                                </NuxtLinkLocale>

                                <NuxtLinkLocale v-if="isSignedIn" :class="primaryLinkClass" to="/account" @click="closeDrawer">{{ $t("nav.profile") }}</NuxtLinkLocale>

                                <NuxtLinkLocale v-else :class="primaryLinkClass" to="/signin" @click="closeDrawer">{{ $t("nav.signIn") }}</NuxtLinkLocale>
                            </div>
                        </section>
                    </nav>
                </div>
            </div>
        </aside>
    </div>
</template>
