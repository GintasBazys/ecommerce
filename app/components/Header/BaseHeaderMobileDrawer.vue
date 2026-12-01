<script setup lang="ts">
import type { LocationItem, NavigationCategory } from "~/types/navigation"

import LanguageSelect from "~/components/Header/LanguageSelect.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseSelect from "~/components/Shared/BaseSelect.vue"
import { useFocusTrap } from "~/composables/shared/useFocusTrap"
import { ALL_PRODUCTS_URL_HANDLE, CATEGORY_HANDLE } from "~/utils/consts"

const props = defineProps<{
    open: boolean
    topOffset: number
    headerHeight: number
    categories: NavigationCategory[]
    locationItems: LocationItem[]
    locationValue: string
    languageItems: LocationItem[]
    languageValue: string
    languageLabel: string
    selectionLoading: boolean
    languageSelectionLoading: boolean
    isSignedIn: boolean
    wishlistCount: number
}>()

const emit = defineEmits<{
    close: []
    "update-location": [value: string]
    "update-language": [value: string]
}>()

const locationModel = computed<string>({
    get: () => props.locationValue,
    set: (value) => emit("update-location", value)
})
const languageModel = computed<string>({
    get: () => props.languageValue,
    set: (value) => emit("update-language", value)
})
const drawerRef = useTemplateRef<HTMLElement>("drawerRef")
const previousBodyOverflow = ref<string>("")
const { localizedPath } = useLocalizedPath()

const drawerTitleId = "mobile-navigation-title"
const drawerDescriptionId = "mobile-navigation-description"

const isOpen = computed<boolean>(() => props.open)

useFocusTrap(drawerRef, isOpen, { onEscape: closeDrawer })

watch(isOpen, (open) => {
    if (!import.meta.client) {
        return
    }

    if (open) {
        previousBodyOverflow.value = document.body.style.overflow
        document.body.style.overflow = "hidden"
        return
    }

    document.body.style.overflow = previousBodyOverflow.value
}, { immediate: true })

onBeforeUnmount(() => {
    if (import.meta.client && props.open) {
        document.body.style.overflow = previousBodyOverflow.value
    }
})

function closeDrawer(): void {
    emit("close")
}

function getCategoryPath(handle: string): string {
    return localizedPath(`${CATEGORY_HANDLE}/${handle}`)
}
</script>

<template>
    <BaseButton
        v-if="open"
        type="button"
        class="fixed inset-0 z-60 bg-slate-950/55"
        aria-label="Close mobile navigation"
        @click="closeDrawer"
    />

    <div v-if="open">
        <aside
            ref="drawerRef"
            class="fixed right-0 bottom-0 z-65 w-72 overflow-hidden border-l border-white/60 bg-linear-to-b from-slate-50 to-slate-100 shadow-2xl sm:w-80"
            :style="{ top: `${topOffset + headerHeight}px` }"
            role="search"
            :aria-labelledby="drawerTitleId"
            :aria-describedby="drawerDescriptionId"
            tabindex="-1"
        >
            <div class="flex h-full min-h-0 flex-col">
                <div class="shrink-0 px-4 pt-4 pb-4">
                    <div class="mb-4 h-px w-full bg-linear-to-r from-slate-400/0 via-amber-500/45 to-slate-400/0"></div>

                    <div class="flex items-center justify-between gap-3">
                        <div>
                            <p
                                class="text-label-2xs tracking-label inline-flex rounded-full border border-amber-200/70 bg-amber-50 px-3 py-1 font-semibold text-amber-900 uppercase"
                            >
                                Navigation
                            </p>
                            <h2 :id="drawerTitleId" class="mt-3 text-lg font-semibold tracking-tight text-slate-950">Menu</h2>
                            <p :id="drawerDescriptionId" class="sr-only">Choose a category, account link, language, or shipping country.</p>
                        </div>

                        <BaseButton
                            type="button"
                            class="shadow-card inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-slate-300/50 bg-linear-to-b from-white to-slate-50 text-slate-700 transition hover:border-amber-200 hover:text-amber-900 focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:outline-hidden"
                            @click="closeDrawer"
                        >
                            <span class="sr-only">Close menu</span>
                            <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4" aria-hidden="true">
                                <path
                                    d="M5.22 5.22a.75.75 0 0 1 1.06 0L10 8.94l3.72-3.72a.75.75 0 1 1 1.06 1.06L11.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06L10 11.06l-3.72 3.72a.75.75 0 1 1-1.06-1.06L8.94 10 5.22 6.28a.75.75 0 0 1 0-1.06Z"
                                />
                            </svg>
                        </BaseButton>
                    </div>
                </div>

                <div class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pb-6">
                    <label class="shadow-panel mt-1 block rounded-3xl border border-white/80 bg-linear-to-b from-white to-slate-50 p-4">
                        <span class="text-label-xs tracking-label mb-2 block font-semibold text-slate-500 uppercase">{{ languageLabel }}</span>

                        <LanguageSelect
                            :language-items="languageItems"
                            :language-value="languageModel"
                            :language-label="languageLabel"
                            :disabled="languageSelectionLoading"
                            @update-language="languageModel = $event"
                        />
                    </label>

                    <label class="shadow-panel mt-1 block rounded-3xl border border-white/80 bg-linear-to-b from-white to-slate-50 p-4">
                        <span class="text-label-xs tracking-label mb-2 block font-semibold text-slate-500 uppercase">Country</span>

                        <BaseSelect
                            v-model="locationModel"
                            class="rounded-xl"
                            :options="locationItems"
                            option-label-key="title"
                            :disabled="selectionLoading"
                        />
                    </label>

                    <nav class="mt-5 grid gap-2" aria-label="Mobile links">
                        <NuxtLink
                            class="shadow-card rounded-2xl border border-transparent bg-white/70 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-amber-200 hover:bg-white"
                            :to="localizedPath(ALL_PRODUCTS_URL_HANDLE)"
                            @click="closeDrawer"
                        >
                            All products
                        </NuxtLink>

                        <NuxtLink
                            class="shadow-card rounded-2xl border border-transparent bg-white/70 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-amber-200 hover:bg-white"
                            :to="localizedPath('/special-offers')"
                            @click="closeDrawer"
                        >
                            Special offers
                        </NuxtLink>

                        <NuxtLink
                            v-for="cat in categories"
                            :key="cat.id"
                            class="shadow-card rounded-2xl border border-transparent bg-white/70 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-amber-200 hover:bg-white"
                            :to="getCategoryPath(cat.handle)"
                            @click="closeDrawer"
                        >
                            {{ cat.name }}
                        </NuxtLink>

                        <NuxtLink
                            v-if="isSignedIn"
                            class="shadow-card rounded-2xl border border-transparent bg-white/70 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-amber-200 hover:bg-white"
                            :to="localizedPath('/account/wishlist')"
                            @click="closeDrawer"
                        >
                            Wishlist<span v-if="wishlistCount" aria-live="polite"> ({{ wishlistCount < 99 ? wishlistCount : "99+" }})</span>
                        </NuxtLink>

                        <NuxtLink
                            v-if="isSignedIn"
                            class="shadow-card rounded-2xl border border-transparent bg-white/70 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-amber-200 hover:bg-white"
                            :to="localizedPath('/account')"
                            @click="closeDrawer"
                        >
                            Profile
                        </NuxtLink>

                        <NuxtLink
                            v-else
                            class="shadow-card rounded-2xl border border-transparent bg-white/70 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-amber-200 hover:bg-white"
                            :to="localizedPath('/signin')"
                            @click="closeDrawer"
                        >
                            Sign in
                        </NuxtLink>
                    </nav>
                </div>
            </div>
        </aside>
    </div>
</template>
