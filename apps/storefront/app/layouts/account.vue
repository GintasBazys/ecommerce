<script setup lang="ts">
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { AccountHighlight, AccountPageContent } from "~/types/content-pages"

import BaseButton from "~/components/Shared/BaseButton.vue"

const route = useRoute()
const router = useRouter()
const customerStore = useCustomerStore()
const wishlistStore = useWishlistStore()
const cartStore = useCartStore()
const { customerEmail, customerFullName } = storeToRefs(customerStore)

type AccountIcon = "dashboard" | "wishlist" | "profile" | "addresses" | "orders"

type AccountSection = {
    label: string
    to: string
    icon: AccountIcon
    content: AccountPageContent
}

const dashboardSection: AccountSection = {
    label: "Dashboard",
    to: "/account",
    icon: "dashboard",
    content: {
        eyebrow: "Account dashboard",
        title: "A cleaner space for everything tied to your customer account.",
        description:
            "Move between profile, addresses, and orders from one shared account shell instead of jumping through disconnected pages."
    }
}

// One entry per account page: its navigation link, breadcrumb label and page header copy.
const accountNav: AccountSection[] = [
    dashboardSection,
    {
        label: "Wishlist",
        to: "/account/wishlist",
        icon: "wishlist",
        content: {
            eyebrow: "Saved products",
            title: "Your wishlist keeps future purchases close at hand.",
            description: "Review saved products, add available items to your cart, or remove anything you no longer need."
        }
    },
    {
        label: "Profile",
        to: "/account/profile",
        icon: "profile",
        content: {
            eyebrow: "Profile settings",
            title: "Keep your details current for smoother future orders.",
            description: "Update the information attached to your account while staying inside the same focused account workspace."
        }
    },
    {
        label: "Addresses",
        to: "/account/address",
        icon: "addresses",
        content: {
            eyebrow: "Saved addresses",
            title: "Manage delivery and billing locations in one place.",
            description: "Add, edit, and review saved addresses without leaving the shared account experience."
        }
    },
    {
        label: "Orders",
        to: "/account/orders",
        icon: "orders",
        content: {
            eyebrow: "Order history",
            title: "Track every purchase from the same account workspace.",
            description: "Browse past orders, inspect statuses, and reopen details without switching into a separate layout."
        }
    }
]

// A single order sits under Orders but has its own header and an extra breadcrumb.
const ORDER_DETAILS_CONTENT: AccountPageContent = {
    eyebrow: "Order details",
    title: "Review a single order with all of its invoice and delivery context.",
    description: "Open one purchase at a time while keeping the broader account navigation close at hand."
}

const activeSection = computed<AccountSection>(() => accountNav.find((item) => isActivePath(item.to)) ?? dashboardSection)
const isOrderDetails = computed<boolean>(() => route.path.startsWith("/account/orders/"))
const pageContent = computed<AccountPageContent>(() => (isOrderDetails.value ? ORDER_DETAILS_CONTENT : activeSection.value.content))

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
    const items: BreadcrumbItem[] = [{ label: "Account", to: "/account" }]

    if (activeSection.value !== dashboardSection) {
        items.push({ label: activeSection.value.label, to: activeSection.value.to })
    }

    if (isOrderDetails.value) {
        items.push({ label: "Order details", to: route.path })
    }

    return items
})

const accountStatus = computed<AccountHighlight[]>(() => [
    {
        label: "Signed in",
        value: customerEmail.value || "Account member"
    },
    {
        label: "Current section",
        value: breadcrumbItems.value[breadcrumbItems.value.length - 1]?.label || "Account"
    }
])

const customerLabel = computed<string>(() => customerFullName.value)

function isActivePath(path: string): boolean {
    if (path === "/account") {
        return route.path === path
    }

    return route.path === path || route.path.startsWith(`${path}/`)
}

function iconPaths(icon: AccountIcon): string[] {
    if (icon === "dashboard") {
        return ["M4 4h7v7H4z", "M13 4h7v5h-7z", "M13 11h7v9h-7z", "M4 13h7v7H4z"]
    }

    if (icon === "profile") {
        return ["M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Z", "M4.5 19.5a7.5 7.5 0 0 1 15 0"]
    }

    if (icon === "wishlist") {
        return ["M12 20.2S4.5 15.7 4.5 9.4A4.4 4.4 0 0 1 12 6.2a4.4 4.4 0 0 1 7.5 3.2c0 6.3-7.5 10.8-7.5 10.8Z"]
    }

    if (icon === "addresses") {
        return ["M12 21s-5.5-5.7-5.5-10a5.5 5.5 0 1 1 11 0c0 4.3-5.5 10-5.5 10Z", "M12 13.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z"]
    }

    return ["M6 7h12", "M8 4h8v4H8z", "M5 7h14v11H5z", "M9 11h6", "M9 15h4"]
}

async function handleLogout(): Promise<void> {
    try {
        const response = await $fetch<{ success: boolean }>("/api/account/logout", { method: "POST" })

        if (response.success) {
            customerStore.clearCustomer()
            wishlistStore.clearWishlist()
            // Logout swaps the signed-in cart for an anonymous copy; load it so no customer details stay in memory.
            cartStore.cart = undefined
            await cartStore.loadCart()
            await router.push("/")
        }
    } catch (error) {
        console.error("Logout failed", error)
    }
}
</script>

<template>
    <main class="min-h-screen bg-slate-50">
        <div class="mx-auto w-full max-w-7xl px-4 pt-12 pb-10 sm:px-6 sm:pt-16 sm:pb-12 xl:pb-16">
            <header class="max-w-4xl">
                <div class="grid gap-4">
                    <nav class="flex flex-wrap items-center gap-2 text-sm text-slate-500" aria-label="Breadcrumb">
                        <template v-for="(item, index) in breadcrumbItems" :key="item.to">
                            <NuxtLink
                                v-if="index < breadcrumbItems.length - 1"
                                :to="item.to"
                                class="rounded-full border border-slate-200 bg-white px-3 py-1.5 transition hover:border-amber-200 hover:text-slate-900"
                            >
                                {{ item.label }}
                            </NuxtLink>
                            <span v-else class="rounded-full border border-slate-200 bg-slate-100 px-3 py-1.5 font-semibold text-slate-900">
                                {{ item.label }}
                            </span>
                            <span v-if="index < breadcrumbItems.length - 1" aria-hidden="true" class="text-slate-400">/</span>
                        </template>
                    </nav>

                    <div class="flex flex-wrap gap-3">
                        <div
                            v-for="item in accountStatus"
                            :key="item.label"
                            class="min-w-40 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
                        >
                            <span class="text-label-xs tracking-label-tight block font-bold text-slate-500 uppercase">{{
                                item.label
                            }}</span>
                            <strong class="mt-1 block text-sm font-semibold text-slate-950">{{ item.value }}</strong>
                        </div>
                    </div>
                </div>

                <div class="mt-5">
                    <span
                        class="bg-brand-100 text-brand-700 text-label-sm tracking-label inline-flex min-h-9 items-center rounded-full px-4 py-2 font-bold uppercase"
                    >
                        {{ pageContent.eyebrow }}
                    </span>
                    <h1 class="mt-4 max-w-2xl text-4xl leading-none font-bold tracking-tight text-slate-950 sm:text-5xl xl:text-6xl">
                        {{ pageContent.title }}
                    </h1>
                    <p class="mt-4 max-w-3xl text-base leading-7 text-slate-600 sm:leading-8">
                        {{ pageContent.description }}
                    </p>
                </div>
            </header>

            <div class="mt-8 grid gap-5 xl:grid-cols-4 xl:items-start">
                <aside class="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 xl:sticky xl:top-6">
                    <div class="flex items-center gap-4 rounded-3xl border border-slate-200 bg-slate-50 p-4">
                        <div
                            class="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-sm font-bold tracking-widest text-amber-900 uppercase ring-1 ring-amber-100"
                        >
                            {{ customerLabel.slice(0, 2) }}
                        </div>
                        <div class="min-w-0">
                            <p class="truncate text-base font-semibold text-slate-950">{{ customerLabel }}</p>
                            <p class="truncate text-sm leading-6 text-slate-600">
                                {{ customerEmail || "Signed in customer" }}
                            </p>
                        </div>
                    </div>

                    <nav class="mt-4 grid gap-2" aria-label="Account navigation">
                        <NuxtLink
                            v-for="item in accountNav"
                            :key="item.to"
                            :to="item.to"
                            class="flex items-center gap-3 rounded-full px-4 py-3 text-sm font-semibold transition motion-reduce:transition-none"
                            :class="
                                isActivePath(item.to)
                                    ? 'bg-amber-50 text-slate-950 ring-1 ring-amber-100'
                                    : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950'
                            "
                        >
                            <span
                                class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border"
                                :class="
                                    isActivePath(item.to)
                                        ? 'border-amber-200 bg-white text-amber-900'
                                        : 'border-slate-200 bg-white text-slate-500'
                                "
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    class="h-4.5 w-4.5"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.8"
                                    aria-hidden="true"
                                >
                                    <path
                                        v-for="path in iconPaths(item.icon)"
                                        :key="path"
                                        :d="path"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                    />
                                </svg>
                            </span>
                            <span>{{ item.label }}</span>
                        </NuxtLink>
                    </nav>

                    <BaseButton
                        type="button"
                        class="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 transition hover:border-amber-200 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:outline-hidden motion-reduce:transition-none"
                        @click="handleLogout"
                    >
                        Log out
                    </BaseButton>
                </aside>

                <section class="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:p-6 xl:col-span-3">
                    <slot />
                </section>
            </div>
        </div>
    </main>
</template>
