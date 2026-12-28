<script setup lang="ts">
import type { OrdersResponse } from "@/types/interfaces"
import type { OrdersListItem } from "~/types/orders"

import { formatDate } from "@/utils/formatDate"
import { formatPrice } from "@/utils/formatPrice"
import OrderStatusBadge from "~/components/Orders/OrderStatusBadge.vue"
import AppPagination from "~/components/Shared/AppPagination.vue"
import BaseSelect from "~/components/Shared/BaseSelect.vue"
import { useApi } from "~/composables/shared/useApi"
import { allProductsPath } from "~/utils/consts"
import { getAccountOrderPath } from "~/utils/orderPaths"
import { getOrderSummary } from "~/utils/orderSummary"

definePageMeta({
    layout: "account",
    middleware: ["auth"]
})

const runtimeConfig = useRuntimeConfig()
const page = ref<number>(1)
const perPage = ref<number>(10)
const ordersStartRef = useTemplateRef<HTMLElement>("ordersStartRef")
const perPageOptions = [5, 10, 20, 50]
const SKELETON_ROWS = 5
const perPageSelectOptions = perPageOptions.map((option) => ({ label: String(option), value: option }))

const { data: ordersData, pending } = await useApi<OrdersResponse>(
    () => {
        const params = new URLSearchParams({
            page: String(page.value),
            limit: String(perPage.value)
        })

        return `/api/orders/orders?${params.toString()}`
    },
    {
        watch: [page, perPage],
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            "x-publishable-api-key": runtimeConfig.public.publishableKey
        }
    }
)

watch(perPage, () => {
    page.value = 1
})

watch(page, async (currentPage, previousPage) => {
    if (!import.meta.client || !previousPage || currentPage === previousPage) {
        return
    }

    await nextTick()

    const anchorTop = ordersStartRef.value?.getBoundingClientRect().top

    if (anchorTop == null) {
        return
    }

    const rawHeaderOffset = window.getComputedStyle(document.documentElement).getPropertyValue("--site-header-offset")
    const headerOffset = Number.parseInt(rawHeaderOffset, 10) || 0
    const extraOffset = 80

    window.scrollTo({
        top: Math.max(0, window.scrollY + anchorTop - headerOffset - extraOffset),
        behavior: "smooth"
    })
})

const orders = computed<OrdersListItem[]>(() => (ordersData.value?.orders || []) as OrdersListItem[])
const totalOrders = computed<number>(() => ordersData.value?.total || 0)
const totalPages = computed<number>(() => Math.max(1, Math.ceil(totalOrders.value / perPage.value)))
// Total quantity across the order's lines; null when the list response leaves the items out.
function itemCount(order: OrdersListItem): number | null {
    return order.items ? order.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0) : null
}
</script>

<template>
    <div class="grid gap-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-sm text-ink-muted" aria-live="polite">
                <template v-if="!pending">{{ $t("orders.list.count", totalOrders) }}</template>
            </p>
            <label class="flex items-center gap-2 text-sm font-medium text-ink-secondary">
                {{ $t("listing.perPage") }}
                <BaseSelect v-model="perPage" :options="perPageSelectOptions" class="min-h-11 w-24" />
            </label>
        </div>

        <div ref="ordersStartRef"></div>

        <div v-if="pending" class="rounded-2xl border border-slate-200 bg-white" role="status">
            <span class="sr-only">{{ $t("orders.list.loading") }}</span>
            <div v-for="row in SKELETON_ROWS" :key="row" class="flex items-center justify-between gap-4 border-b border-slate-200 p-4 last:border-b-0 sm:px-5" aria-hidden="true">
                <div class="grid gap-2">
                    <div class="h-4 w-24 animate-pulse rounded bg-slate-200"></div>
                    <div class="h-4 w-36 animate-pulse rounded bg-slate-200 md:hidden"></div>
                </div>
                <div class="hidden h-4 w-24 animate-pulse rounded bg-slate-200 md:block"></div>
                <div class="h-7 w-24 animate-pulse rounded-full bg-slate-200"></div>
                <div class="hidden h-4 w-16 animate-pulse rounded bg-slate-200 md:block"></div>
                <div class="hidden h-4 w-12 animate-pulse rounded bg-slate-200 md:block"></div>
            </div>
        </div>

        <template v-else-if="orders.length">
            <div class="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white md:block">
                <table class="w-full text-left text-sm">
                    <caption class="sr-only">{{ $t("orders.list.caption") }}</caption>
                    <thead class="border-b border-slate-200 bg-surface-soft text-ink-muted">
                        <tr>
                            <th scope="col" class="px-5 py-3 font-semibold">{{ $t("orders.order") }}</th>
                            <th scope="col" class="px-5 py-3 font-semibold">{{ $t("orders.list.date") }}</th>
                            <th scope="col" class="px-5 py-3 font-semibold">{{ $t("orders.list.status") }}</th>
                            <th scope="col" class="px-5 py-3 text-right font-semibold">{{ $t("orders.items") }}</th>
                            <th scope="col" class="px-5 py-3 text-right font-semibold">{{ $t("cart.total") }}</th>
                            <th scope="col" class="px-5 py-3"><span class="sr-only">{{ $t("orders.list.actions") }}</span></th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200">
                        <tr v-for="order in orders" :key="order.id">
                            <th scope="row" class="px-5 py-3 font-semibold text-ink-primary">#{{ order.display_id }}</th>
                            <td class="px-5 py-3 text-ink-secondary">{{ formatDate(order.created_at) }}</td>
                            <td class="px-5 py-3"><OrderStatusBadge :order="order" /></td>
                            <td class="px-5 py-3 text-right text-ink-secondary">{{ itemCount(order) ?? "–" }}</td>
                            <td class="px-5 py-3 text-right font-semibold text-ink-primary">{{ formatPrice(getOrderSummary(order).total, order.currency_code) }}</td>
                            <td class="px-5 py-1 text-right">
                                <NuxtLinkLocale
                                    :to="getAccountOrderPath(order.id)"
                                    class="inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-ink-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                                    :aria-label="$t('orders.list.viewOrder', { number: order.display_id })"
                                >
                                    {{ $t("orders.list.view") }}
                                </NuxtLinkLocale>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <ul class="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white md:hidden">
                <li v-for="order in orders" :key="order.id">
                    <NuxtLinkLocale
                        :to="getAccountOrderPath(order.id)"
                        class="grid gap-2 rounded-2xl p-4 transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden motion-reduce:transition-none"
                    >
                        <span class="flex items-center justify-between gap-3">
                            <span class="font-semibold text-ink-primary">{{ $t("orders.number", { number: order.display_id }) }}</span>
                            <OrderStatusBadge :order="order" />
                        </span>
                        <span class="flex items-center justify-between gap-3 text-sm text-ink-muted">
                            <span>
                                {{ formatDate(order.created_at) }}<template v-if="itemCount(order) !== null">
                                    · {{ $t("checkout.summary.items", itemCount(order) ?? 0) }}</template
                                >
                            </span>
                            <span class="font-semibold text-ink-primary">{{ formatPrice(getOrderSummary(order).total, order.currency_code) }}</span>
                        </span>
                    </NuxtLinkLocale>
                </li>
            </ul>
        </template>

        <section v-else class="max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8" aria-labelledby="no-orders-title">
            <h2 id="no-orders-title" class="text-xl font-bold text-ink-primary">{{ $t("orders.list.emptyTitle") }}</h2>
            <p class="mt-2 text-sm leading-6 text-ink-muted">{{ $t("orders.list.emptyText") }}</p>
            <NuxtLinkLocale :to="allProductsPath()" class="ui-btn-accent mt-5 px-6">{{ $t("orders.list.startShopping") }}</NuxtLinkLocale>
        </section>

        <AppPagination v-model:page="page" :total-pages="totalPages" :label="$t('orders.list.pages')" />
    </div>
</template>
