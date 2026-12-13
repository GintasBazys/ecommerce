<script setup lang="ts">
import BaseButton from "~/components/Shared/BaseButton.vue"

const props = defineProps<{
    itemCount: number
    wishlistCount: number
    isAuthenticated: boolean
    menuOpen?: boolean
}>()

const emit = defineEmits<{
    menu: []
}>()

function countLabel(count: number): string {
    return count < 99 ? String(count) : "99+"
}

// The badges are decorative; the counts are part of each link's name so screen readers hear them too.
const wishlistLabel = computed<string>(() =>
    props.wishlistCount ? `Wishlist, ${countLabel(props.wishlistCount)} item${props.wishlistCount === 1 ? "" : "s"}` : "Wishlist"
)
const cartLabel = computed<string>(() =>
    props.itemCount ? `Cart, ${countLabel(props.itemCount)} item${props.itemCount === 1 ? "" : "s"}` : "Cart"
)

const iconLinkClass =
    "group relative inline-flex rounded-full focus-visible:outline-hidden"
const iconClass =
    "shadow-card inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-slate-300/50 bg-linear-to-b from-white to-slate-50 text-slate-700 transition group-hover:border-amber-200 group-hover:text-amber-900 group-focus-visible:ring-2 group-focus-visible:ring-amber-300"
</script>

<template>
    <div class="flex items-center gap-2">
        <NuxtLink :to="isAuthenticated ? '/account/wishlist' : '/signin'" :class="iconLinkClass" :aria-label="wishlistLabel">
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
                class="bg-rose-500 text-label-xs absolute -top-1 -right-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full px-1 font-semibold text-white ring-2 ring-white"
                aria-hidden="true"
            >
                {{ countLabel(wishlistCount) }}
            </span>
        </NuxtLink>

        <NuxtLink to="/cart" :class="iconLinkClass" :aria-label="cartLabel">
            <span :class="iconClass">
                <svg viewBox="0 0 24 24" fill="none" class="h-5 w-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path d="M3 4h2l1.2 9.2a2 2 0 0 0 2 1.8h7.7a2 2 0 0 0 2-1.5L20 7H7" stroke-linecap="round" stroke-linejoin="round" />
                    <circle cx="10" cy="19" r="1.4" />
                    <circle cx="17" cy="19" r="1.4" />
                </svg>
            </span>
            <span
                v-if="itemCount"
                class="bg-accent-500 text-label-xs absolute -top-1 -right-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full px-1 font-semibold text-slate-950 ring-2 ring-white"
                aria-hidden="true"
            >
                {{ countLabel(itemCount) }}
            </span>
        </NuxtLink>

        <NuxtLink
            class="shadow-card hidden items-center rounded-full border border-slate-200 bg-white/85 px-3 py-2 text-base font-semibold text-slate-700 transition hover:border-amber-200 hover:text-amber-900 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden xl:inline-flex"
            :to="isAuthenticated ? '/account' : '/signin'"
        >
            {{ isAuthenticated ? "Profile" : "Sign in" }}
        </NuxtLink>

        <BaseButton
            type="button"
            class="shadow-card inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-slate-300/50 bg-linear-to-b from-white to-slate-50 text-slate-700 transition hover:border-amber-200 hover:text-amber-900 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden lg:hidden"
            aria-haspopup="dialog"
            :aria-expanded="menuOpen ? 'true' : 'false'"
            @click="emit('menu')"
        >
            <span class="sr-only">Open menu</span>
            <svg viewBox="0 0 24 24" fill="none" class="h-5 w-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" stroke-linecap="round" />
            </svg>
        </BaseButton>
    </div>
</template>
