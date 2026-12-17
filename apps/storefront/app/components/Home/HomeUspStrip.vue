<script setup lang="ts">
const { t } = useI18n()
type UspItem = {
    title: string
    text: string
    to: string
    icon: "truck" | "return" | "lock" | "chat"
}

const items: UspItem[] = [
    { title: t("home.usp.shippingTitle"), text: t("home.usp.shippingText"), to: "/shipping", icon: "truck" },
    { title: t("home.usp.returnsTitle"), text: t("home.usp.returnsText"), to: "/returns", icon: "return" },
    { title: t("home.usp.paymentTitle"), text: t("home.usp.paymentText"), to: "/shipping", icon: "lock" },
    { title: t("home.usp.supportTitle"), text: t("home.usp.supportText"), to: "/contact", icon: "chat" }
]
</script>

<template>
    <section class="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6" :aria-label="$t('home.usp.label')">
        <ul class="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-2 lg:grid-cols-4">
            <li v-for="item in items" :key="item.title">
                <NuxtLinkLocale :to="item.to" class="flex h-full flex-col items-start gap-2 rounded-xl p-3 transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden sm:flex-row sm:items-center sm:gap-3">
                    <span class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-50 text-accent-800" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" class="h-5 w-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                            <template v-if="item.icon === 'truck'">
                                <path d="M3 6h11v9H3zM14 9h4l3 3v3h-7" />
                                <circle cx="7" cy="17.5" r="1.5" />
                                <circle cx="17" cy="17.5" r="1.5" />
                            </template>
                            <template v-else-if="item.icon === 'return'">
                                <path d="M9 14 4 9l5-5" />
                                <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
                            </template>
                            <template v-else-if="item.icon === 'lock'">
                                <rect x="5" y="11" width="14" height="9" rx="2" />
                                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                            </template>
                            <template v-else>
                                <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
                            </template>
                        </svg>
                    </span>
                    <span class="min-w-0">
                        <span class="block text-sm leading-5 font-semibold text-ink-primary">{{ item.title }}</span>
                        <span class="mt-0.5 block text-xs leading-4 text-ink-muted">{{ item.text }}</span>
                    </span>
                </NuxtLinkLocale>
            </li>
        </ul>
    </section>
</template>
