<script setup lang="ts">
import type { BreadcrumbItem } from "~/types/breadcrumbs"

import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import PageHeader from "~/components/Shared/PageHeader.vue"
import { ACCOUNT_ORDER_ROUTE, useAccountOrder } from "~/composables/account/useAccountOrder"
import { useSiteIdentity } from "~/composables/shared/useStructuredData"

const { $api } = useNuxtApp()

const { t } = useI18n()

const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const routeBaseName = useRouteBaseName()
const customerStore = useCustomerStore()
const wishlistStore = useWishlistStore()
const cartStore = useCartStore()
const { customerEmail, customerFullName } = storeToRefs(customerStore)
const { siteName } = useSiteIdentity()

type AccountIcon = "dashboard" | "wishlist" | "profile" | "addresses" | "orders"

type AccountSection = {
    label: string
    // The page's h1; the dashboard's differs from its nav label.
    title: string
    to: string
    icon: AccountIcon
}

const dashboardSection: AccountSection = { label: t("account.nav.overview"), title: t("nav.myAccount"), to: "/account", icon: "dashboard" }

const accountNav: AccountSection[] = [
    dashboardSection,
    { label: t("account.nav.orders"), title: t("account.nav.orders"), to: "/account/orders", icon: "orders" },
    { label: t("nav.wishlist"), title: t("nav.wishlist"), to: "/account/wishlist", icon: "wishlist" },
    { label: t("account.nav.addresses"), title: t("account.nav.addresses"), to: "/account/address", icon: "addresses" },
    { label: t("nav.profile"), title: t("nav.profile"), to: "/account/profile", icon: "profile" }
]

const ICON_PATHS: Record<AccountIcon, string[]> = {
    dashboard: ["M4 4h7v7H4z", "M13 4h7v5h-7z", "M13 11h7v9h-7z", "M4 13h7v7H4z"],
    profile: ["M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Z", "M4.5 19.5a7.5 7.5 0 0 1 15 0"],
    wishlist: ["M12 20.2S4.5 15.7 4.5 9.4A4.4 4.4 0 0 1 12 6.2a4.4 4.4 0 0 1 7.5 3.2c0 6.3-7.5 10.8-7.5 10.8Z"],
    addresses: ["M12 21s-5.5-5.7-5.5-10a5.5 5.5 0 1 1 11 0c0 4.3-5.5 10-5.5 10Z", "M12 13.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z"],
    orders: ["M6 7h12", "M8 4h8v4H8z", "M5 7h14v11H5z", "M9 11h6", "M9 15h4"]
}

const isOrderDetails = computed<boolean>(() => routeBaseName(route) === ACCOUNT_ORDER_ROUTE)
// A section covers its page and the pages below it (an order under Orders); the dashboard only its own.
const activeSection = computed<AccountSection>(
    () =>
        accountNav.find((item) => {
            const path = localePath(item.to)
            return route.path === path || (item !== dashboardSection && route.path.startsWith(`${path}/`))
        }) ?? dashboardSection
)

// A single order's number comes from the order itself; the order page reads the same shared request.
const { data: order } = await useAccountOrder()
const orderTitle = computed<string>(() => (order.value ? t("orders.number", { number: order.value.display_id || order.value.id }) : t("orders.details")))

const pageTitle = computed<string>(() => (isOrderDetails.value ? orderTitle.value : activeSection.value.title))

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
    const items: BreadcrumbItem[] = [{ label: t("nav.home"), to: "/" }]

    if (activeSection.value === dashboardSection) {
        items.push({ label: t("nav.myAccount") })
        return items
    }

    items.push({ label: t("nav.myAccount"), to: "/account" })

    if (isOrderDetails.value) {
        items.push({ label: activeSection.value.label, to: activeSection.value.to }, { label: orderTitle.value })
    } else {
        items.push({ label: activeSection.value.label })
    }

    return items
})

// Account pages are private: keep them out of search results (robots.txt disallows them as well).
useSeoMeta({
    title: () => `${pageTitle.value} | ${siteName.value}`,
    robots: "noindex,nofollow"
})

async function handleLogout(): Promise<void> {
    try {
        const response = await $api<{ success: boolean }>("/api/account/logout", { method: "POST" })

        if (response.success) {
            customerStore.clearCustomer()
            wishlistStore.clearWishlist()
            // Logout swaps the signed-in cart for an anonymous copy; load it so no customer details stay in memory.
            cartStore.cart = undefined
            await cartStore.loadCart()
            await router.push(localePath("/"))
        }
    } catch (error) {
        console.error("Logout failed", error)
    }
}
</script>

<template>
    <div class="min-h-screen bg-surface-soft pb-16">
        <div class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <AppBreadcrumbs :items="breadcrumbItems" class="mb-5" />
            <PageHeader :title="pageTitle" />

            <div class="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start">
                <aside class="min-w-0 lg:sticky lg:top-6 lg:rounded-2xl lg:border lg:border-slate-200 lg:bg-white lg:p-3">
                    <div class="hidden border-b border-slate-200 px-3 pt-2 pb-4 lg:block">
                        <p class="truncate text-sm font-semibold text-ink-primary">{{ customerFullName }}</p>
                        <p v-if="customerEmail" class="truncate text-sm text-ink-muted">{{ customerEmail }}</p>
                    </div>

                    <!-- Below lg the links wrap as pills above the page content, so every section stays visible
                         without sideways scrolling (which a mouse wheel cannot do). -->
                    <div class="grid gap-1 lg:block">
                        <nav :aria-label="$t('nav.account')" class="lg:mt-3">
                            <ul class="flex flex-wrap gap-2 lg:grid lg:gap-1">
                                <li v-for="item in accountNav" :key="item.to">
                                    <NuxtLinkLocale
                                        :to="item.to"
                                        class="flex min-h-11 items-center gap-2.5 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden motion-reduce:transition-none lg:rounded-xl lg:border-0 lg:px-3"
                                        :class="
                                            item === activeSection
                                                ? 'border-accent-300 bg-accent-50 text-ink-primary'
                                                : 'border-slate-200 bg-white text-ink-secondary hover:bg-slate-50 hover:text-ink-primary'
                                        "
                                        :aria-current="item === activeSection ? 'page' : undefined"
                                    >
                                        <svg
                                            viewBox="0 0 24 24"
                                            class="h-4.5 w-4.5 shrink-0"
                                            :class="item === activeSection ? 'text-accent-700' : 'text-slate-400'"
                                            fill="none"
                                            stroke="currentColor"
                                            stroke-width="1.8"
                                            aria-hidden="true"
                                        >
                                            <path v-for="path in ICON_PATHS[item.icon]" :key="path" :d="path" stroke-linecap="round" stroke-linejoin="round" />
                                        </svg>
                                        {{ item.label }}
                                    </NuxtLinkLocale>
                                </li>
                            </ul>
                        </nav>

                        <div class="lg:mt-3 lg:border-t lg:border-slate-200 lg:pt-3">
                            <button
                                type="button"
                                class="inline-flex min-h-11 items-center gap-2.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap text-ink-muted transition hover:bg-slate-50 hover:text-ink-primary focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden motion-reduce:transition-none lg:flex lg:w-full lg:rounded-xl lg:px-3"
                                @click="handleLogout"
                            >
                                <svg viewBox="0 0 24 24" class="h-4.5 w-4.5 shrink-0 text-slate-400" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                                    <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" stroke-linecap="round" stroke-linejoin="round" />
                                    <path d="M10 16l-4-4 4-4M6 12h9" stroke-linecap="round" stroke-linejoin="round" />
                                </svg>
                                {{ $t("account.logOut") }}
                            </button>
                        </div>
                    </div>
                </aside>

                <div class="min-w-0">
                    <slot />
                </div>
            </div>
        </div>
    </div>
</template>
