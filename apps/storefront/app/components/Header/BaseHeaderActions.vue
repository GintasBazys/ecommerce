<script setup lang="ts">
import BaseButton from "~/components/Shared/BaseButton.vue"
import { formatBadgeCount } from "~/utils/formatBadgeCount"

const { t } = useI18n()

const props = defineProps<{
    itemCount: number
    wishlistCount: number
    isAuthenticated: boolean
}>()

const emit = defineEmits<{
    menu: []
}>()

// The badges are decorative; the counts are part of each link's name so screen readers hear them too.
function linkLabel(name: string, count: number): string {
    return count ? t("header.linkWithCount", { name, count: formatBadgeCount(count) }, count) : name
}

const wishlistLabel = computed<string>(() => linkLabel(t("nav.wishlist"), props.wishlistCount))
const cartLabel = computed<string>(() => linkLabel(t("nav.cart"), props.itemCount))

const iconLinkClass =
    "group relative inline-flex rounded-full focus-visible:outline-hidden"
const iconClass =
    "shadow-card inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-slate-300/50 bg-linear-to-b from-white to-slate-50 text-ink-secondary transition group-hover:border-accent-200 group-hover:text-accent-900 group-focus-visible:ring-2 group-focus-visible:ring-focus"
</script>

<template>
    <div class="flex items-center gap-2">
        <NuxtLinkLocale :to="isAuthenticated ? '/account/wishlist' : '/signin'" :class="iconLinkClass" :aria-label="wishlistLabel">
            <span :class="iconClass">
                <svg viewBox="0 0 24 24" fill="none" class="h-5 w-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path
                        d="M12 20.2S4.5 15.7 4.5 9.4A4.4 4.4 0 0 1 12 6.2a4.4 4.4 0 0 1 7.5 3.2c0 6.3-7.5 10.8-7.5 10.8Z"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            </span>
            <span
                v-if="wishlistCount"
                class="bg-danger-500 text-label-xs absolute -top-1 -right-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full px-1 font-semibold text-white ring-2 ring-white"
                aria-hidden="true"
            >
                {{ formatBadgeCount(wishlistCount) }}
            </span>
        </NuxtLinkLocale>

        <NuxtLinkLocale to="/cart" :class="iconLinkClass" :aria-label="cartLabel">
            <span :class="iconClass">
                <svg viewBox="0 0 24 24" fill="none" class="h-5 w-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path d="M3 4h2l1.2 9.2a2 2 0 0 0 2 1.8h7.7a2 2 0 0 0 2-1.5L20 7H7" stroke-linecap="round" stroke-linejoin="round" />
                    <circle cx="10" cy="19" r="1.4" />
                    <circle cx="17" cy="19" r="1.4" />
                </svg>
            </span>
            <span
                v-if="itemCount"
                class="bg-accent-cta text-label-xs absolute -top-1 -right-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full px-1 font-semibold text-ink-primary ring-2 ring-white"
                aria-hidden="true"
            >
                {{ formatBadgeCount(itemCount) }}
            </span>
        </NuxtLinkLocale>

        <NuxtLinkLocale
            class="shadow-card hidden items-center rounded-full border border-slate-200 bg-white/85 px-3 py-2 text-base font-semibold text-ink-secondary transition hover:border-accent-200 hover:text-accent-900 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden xl:inline-flex"
            :to="isAuthenticated ? '/account' : '/signin'"
        >
            {{ isAuthenticated ? $t("nav.profile") : $t("nav.signIn") }}
        </NuxtLinkLocale>

        <BaseButton
            type="button"
            class="shadow-card inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-slate-300/50 bg-linear-to-b from-white to-slate-50 text-ink-secondary transition hover:border-accent-200 hover:text-accent-900 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden lg:hidden"
            aria-haspopup="dialog"
            @click="emit('menu')"
        >
            <span class="sr-only">{{ $t("header.openMenu") }}</span>
            <svg viewBox="0 0 24 24" fill="none" class="h-5 w-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" stroke-linecap="round" />
            </svg>
        </BaseButton>
    </div>
</template>
