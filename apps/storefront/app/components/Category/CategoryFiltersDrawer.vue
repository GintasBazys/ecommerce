<script setup lang="ts">
import { useMediaQuery } from "@vueuse/core"

import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseModal from "~/components/Shared/BaseModal.vue"

// The listing filters below the lg breakpoint, where the sidebar is hidden; the panel goes in the default slot.
defineProps<{
    activeFilterCount: number
    // The listing's product count, such as "12 products".
    countLabel: string
}>()

const emit = defineEmits<{
    clearAll: []
}>()

const isOpen = defineModel<boolean>({ required: true })
const titleId = useId()

// The drawer is hidden from the lg breakpoint up, so close it if the window grows past it while open.
const isDesktop = useMediaQuery("(min-width: 1024px)")
watch(isDesktop, (desktop) => {
    if (desktop) {
        isOpen.value = false
    }
})
</script>

<template>
    <BaseModal v-model="isOpen" :title-id="titleId" :show-close-button="false" mobile-mode="drawer" size="sm">
        <template #default="{ close }">
            <div class="sticky top-0 z-10 flex min-h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4">
                <h2 :id="titleId" class="text-base font-bold text-ink-primary">{{ $t("listing.filters") }}</h2>
                <button
                    type="button"
                    class="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                    :aria-label="$t('listing.closeFilters')"
                    @click="close"
                >
                    <svg viewBox="0 0 20 20" fill="none" class="h-5 w-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path d="M5 5L15 15" stroke-linecap="round" />
                        <path d="M15 5L5 15" stroke-linecap="round" />
                    </svg>
                </button>
            </div>

            <div class="px-4">
                <slot />
            </div>

            <div class="sticky bottom-0 grid grid-cols-2 gap-3 border-t border-slate-200 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                <BaseButton variant="secondary" :disabled="!activeFilterCount" @click="emit('clearAll')">{{ $t("listing.clearAll") }}</BaseButton>
                <BaseButton variant="primary" @click="close">{{ $t("listing.show", { count: countLabel }) }}</BaseButton>
            </div>
        </template>
    </BaseModal>
</template>
