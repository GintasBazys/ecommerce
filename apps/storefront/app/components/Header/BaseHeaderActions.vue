<script setup lang="ts">
import BaseButton from "~/components/Shared/BaseButton.vue"

defineProps<{
    itemCount: number
    wishlistCount: number
    isAuthenticated: boolean
}>()

const emit = defineEmits<{
    menu: []
}>()

const { localizedPath } = useLocalizedPath()
</script>

<template>
    <div class="flex items-center gap-2">
        <NuxtLink :to="isAuthenticated ? localizedPath('/account/wishlist') : localizedPath('/signin')" class="relative inline-flex">
            <span class="shadow-card inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-slate-300/50 bg-linear-to-b from-white to-slate-50 text-slate-700 transition hover:border-amber-200 hover:text-amber-900 focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:outline-hidden">
                <span class="sr-only">Open wishlist</span>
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
                aria-live="polite"
            >
                {{ wishlistCount < 99 ? wishlistCount : "99+" }}
            </span>
        </NuxtLink>

        <NuxtLink :to="localizedPath('/cart')" class="relative inline-flex">
            <span class="shadow-card inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-slate-300/50 bg-linear-to-b from-white to-slate-50 text-slate-700 transition hover:border-amber-200 hover:text-amber-900 focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:outline-hidden">
                <span class="sr-only">Open cart</span>
                <svg viewBox="0 0 24 24" fill="none" class="h-5 w-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path d="M3 4h2l1.2 9.2a2 2 0 0 0 2 1.8h7.7a2 2 0 0 0 2-1.5L20 7H7" stroke-linecap="round" stroke-linejoin="round" />
                    <circle cx="10" cy="19" r="1.4" />
                    <circle cx="17" cy="19" r="1.4" />
                </svg>
            </span>
            <span
                v-if="itemCount"
                class="bg-accent-500 text-label-xs absolute -top-1 -right-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full px-1 font-semibold text-slate-950 ring-2 ring-white"
            >
                {{ itemCount < 99 ? itemCount : "99+" }}
            </span>
        </NuxtLink>

        <NuxtLink
            v-if="isAuthenticated"
            class="shadow-card hidden items-center rounded-full border border-slate-200 bg-white/85 px-3 py-2 text-base font-semibold text-slate-700 transition hover:border-amber-200 hover:text-amber-900 xl:inline-flex"
            :to="localizedPath('/account')"
        >
            Profile
        </NuxtLink>
        <NuxtLink
            v-else
            class="shadow-card hidden items-center rounded-full border border-slate-200 bg-white/85 px-3 py-2 text-base font-semibold text-slate-700 transition hover:border-amber-200 hover:text-amber-900 xl:inline-flex"
            :to="localizedPath('/signin')"
        >
            Sign in
        </NuxtLink>

        <BaseButton
            type="button"
            class="shadow-card inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-slate-300/50 bg-linear-to-b from-white to-slate-50 text-slate-700 transition hover:border-amber-200 hover:text-amber-900 focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:outline-hidden lg:hidden"
            @click="emit('menu')"
        >
            <span class="sr-only">Open menu</span>
            <svg viewBox="0 0 24 24" fill="none" class="h-5 w-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" stroke-linecap="round" />
            </svg>
        </BaseButton>
    </div>
</template>
