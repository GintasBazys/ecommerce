<script setup lang="ts">
import type { OrdersResponse } from "@/types/interfaces"
import type { CustomerAddressDTO } from "@medusajs/types"

import OrderStatusBadge from "~/components/Orders/OrderStatusBadge.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import { useApi } from "~/composables/shared/useApi"
import { allProductsPath, DEFAULT_CURENCY } from "~/utils/consts"
import { formatDate } from "~/utils/formatDate"
import { formatPrice } from "~/utils/formatPrice"
import { getAccountOrderPath } from "~/utils/orderPaths"
import { getOrderSummary } from "~/utils/orderSummary"

const { t } = useI18n()

definePageMeta({
    layout: "account",
    middleware: ["auth"]
})

const RECENT_ORDER_COUNT = 3
// Enough to find the default address without paging through the address book.
const ADDRESS_LOOKUP_LIMIT = 50

const { itemCount: wishlistCount } = storeToRefs(useWishlistStore())
const { selectedRegion } = storeToRefs(useRegionStore())

// Store credit (backend loyalty plugin) in the shopper's current currency, shown only when there is some.
const storeCreditCurrency = computed<string>(() => selectedRegion.value?.currency_code ?? DEFAULT_CURENCY)
const { data: storeCreditData } = useApi<{ balance: number; currency_code: string }>("/api/account/store-credit", {
    lazy: true,
    query: { currency_code: storeCreditCurrency },
    credentials: "include"
})
const storeCreditBalance = computed<number>(() => storeCreditData.value?.balance ?? 0)

const [{ data: ordersData, pending: ordersPending, error: ordersError }, { data: addressData, pending: addressPending, error: addressError }] =
    await Promise.all([
        useApi<OrdersResponse>("/api/orders/orders", {
            query: { page: 1, limit: RECENT_ORDER_COUNT },
            credentials: "include"
        }),
        useApi<{ addresses: CustomerAddressDTO[]; count: number }>("/api/account/get-addresses", {
            query: { limit: ADDRESS_LOOKUP_LIMIT, offset: 0 },
            credentials: "include"
        })
    ])

const recentOrders = computed(() => ordersData.value?.orders ?? [])
const totalOrders = computed<number>(() => ordersData.value?.total ?? 0)
const addressCount = computed<number>(() => addressData.value?.count ?? 0)
const defaultAddress = computed<CustomerAddressDTO | null>(
    () => addressData.value?.addresses.find((address) => address.is_default_shipping) ?? null
)
const defaultAddressLines = computed<string[]>(() => {
    const address = defaultAddress.value

    if (!address) {
        return []
    }

    return [
        [address.first_name, address.last_name].filter(Boolean).join(" "),
        address.address_1,
        address.address_2,
        [address.postal_code, address.city].filter(Boolean).join(" "),
        [address.province, address.country_code?.toUpperCase()].filter(Boolean).join(", ")
    ].filter((line): line is string => Boolean(line))
})

const quickLinks = [
    { label: t("account.home.trackOrder"), to: "/order-status" },
    { label: t("account.home.browseProducts"), to: allProductsPath() },
    { label: t("nav.returns"), to: "/returns" },
    { label: t("nav.contact"), to: "/contact" }
] as const
</script>

<template>
    <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
        <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="recent-orders-heading">
            <div class="flex items-center justify-between gap-3">
                <h2 id="recent-orders-heading" class="text-lg font-bold text-ink-primary">{{ $t("account.home.recentOrders") }}</h2>
                <NuxtLinkLocale
                    v-if="totalOrders > 0"
                    to="/account/orders"
                    class="-mr-2 inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-ink-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                >
                    {{ $t("account.home.allOrders", { count: totalOrders }) }}
                </NuxtLinkLocale>
            </div>

            <ul v-if="ordersPending" class="mt-3 divide-y divide-slate-200" aria-hidden="true">
                <li v-for="row in RECENT_ORDER_COUNT" :key="row" class="flex items-center justify-between gap-4 py-4">
                    <div class="grid gap-2">
                        <div class="h-4 w-28 animate-pulse rounded bg-slate-200"></div>
                        <div class="h-4 w-40 animate-pulse rounded bg-slate-200"></div>
                    </div>
                    <div class="h-7 w-24 animate-pulse rounded-full bg-slate-200"></div>
                </li>
            </ul>

            <AlertMessage v-else-if="ordersError" class="mt-4">{{ $t("account.home.ordersFailed") }}</AlertMessage>

            <ul v-else-if="recentOrders.length" class="mt-3 divide-y divide-slate-200">
                <li v-for="order in recentOrders" :key="order.id">
                    <NuxtLinkLocale
                        :to="getAccountOrderPath(order.id)"
                        class="-mx-2 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg px-2 py-3 transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden motion-reduce:transition-none"
                    >
                        <span class="grid gap-0.5">
                            <span class="text-sm font-semibold text-ink-primary">{{ $t("orders.number", { number: order.display_id }) }}</span>
                            <span class="text-sm text-ink-muted">
                                {{ formatDate(order.created_at) }} · {{ formatPrice(getOrderSummary(order).total, order.currency_code) }}
                            </span>
                        </span>
                        <OrderStatusBadge :order="order" />
                    </NuxtLinkLocale>
                </li>
            </ul>

            <div v-else class="mt-3">
                <p class="text-sm text-ink-muted">{{ $t("account.home.noOrders") }}</p>
                <NuxtLinkLocale :to="allProductsPath()" class="ui-btn-accent mt-4 px-6">{{ $t("orders.list.startShopping") }}</NuxtLinkLocale>
            </div>
        </section>

        <div class="grid gap-6 sm:grid-cols-2 xl:grid-cols-1">
            <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="default-address-heading">
                <h2 id="default-address-heading" class="text-lg font-bold text-ink-primary">{{ $t("account.home.defaultAddress") }}</h2>

                <div v-if="addressPending" class="mt-3 grid gap-2" aria-hidden="true">
                    <div v-for="row in 3" :key="row" class="h-4 w-3/4 animate-pulse rounded bg-slate-200"></div>
                </div>
                <p v-else-if="addressError" class="mt-2 text-sm text-danger-700">{{ $t("account.home.addressesFailed") }}</p>
                <address v-else-if="defaultAddress" class="mt-2 text-sm leading-6 text-ink-secondary not-italic">
                    <span v-for="line in defaultAddressLines" :key="line" class="block">{{ line }}</span>
                </address>
                <p v-else class="mt-2 text-sm text-ink-muted">
                    {{ addressCount ? $t("account.home.noDefault", { count: addressCount }) : $t("account.address.empty") }}
                </p>

                <NuxtLinkLocale
                    to="/account/address"
                    class="-ml-2 mt-2 inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-ink-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                >
                    {{ $t("account.home.manageAddresses") }}
                </NuxtLinkLocale>
            </section>

            <section
                v-if="storeCreditBalance > 0"
                class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
                aria-labelledby="store-credit-heading"
            >
                <h2 id="store-credit-heading" class="text-lg font-bold text-ink-primary">{{ $t("cart.credits.storeCredit") }}</h2>
                <p class="mt-2 text-2xl font-bold text-ink-primary">{{ formatPrice(storeCreditBalance, storeCreditCurrency) }}</p>
                <p class="mt-1 text-sm text-ink-muted">{{ $t("account.home.storeCreditText") }}</p>
            </section>

            <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="wishlist-summary-heading">
                <h2 id="wishlist-summary-heading" class="text-lg font-bold text-ink-primary">{{ $t("nav.wishlist") }}</h2>
                <p class="mt-2 text-sm text-ink-muted">
                    {{ $t("account.savedProducts", wishlistCount) }}
                </p>
                <NuxtLinkLocale
                    to="/account/wishlist"
                    class="-ml-2 mt-2 inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-ink-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                >
                    {{ $t("account.home.viewWishlist") }}
                </NuxtLinkLocale>
            </section>

            <nav class="rounded-2xl border border-slate-200 bg-white p-5 sm:col-span-2 sm:p-6 xl:col-span-1" aria-labelledby="quick-links-heading">
                <h2 id="quick-links-heading" class="text-lg font-bold text-ink-primary">{{ $t("account.home.quickLinks") }}</h2>
                <ul class="mt-2 grid gap-x-4 sm:grid-cols-2 xl:grid-cols-1">
                    <li v-for="link in quickLinks" :key="link.to">
                        <NuxtLinkLocale
                            :to="link.to"
                            class="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-ink-secondary hover:text-ink-primary hover:underline focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                        >
                            {{ link.label }} <span aria-hidden="true">→</span>
                        </NuxtLinkLocale>
                    </li>
                </ul>
            </nav>
        </div>
    </div>
</template>
