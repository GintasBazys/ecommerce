<script setup lang="ts">
import type { OrderDTO } from "@medusajs/types"
import type { OrderAddress, OrderSupportFact } from "~/types/orders"

import { formatPaymentStatus, formatStorefrontOrderStatus } from "@/enumerators/order"
import { formatDate } from "@/utils/formatDate"
import { formatPrice } from "@/utils/formatPrice"
import OrderAccessForm from "~/components/Orders/OrderAccessForm.vue"
import { useAnalytics } from "~/composables/analytics/useAnalytics"
import { useApi } from "~/composables/shared/useApi"
import { purchaseParams } from "~/utils/analytics"
import { getCreditRows } from "~/utils/cartCredits"
import { DEFAULT_CURENCY } from "~/utils/consts"
import { countryName } from "~/utils/countryName"
import { getOrderInvoicePath, getOrderStatusPath } from "~/utils/orderPaths"

const { t } = useI18n()

definePageMeta({ layout: "checkout" })

useHead({
    title: `${t("orders.completed.metaTitle")} | Medusa Commerce`,
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})

const route = useRoute()
const orderId = computed<string>(() => String(route.query.orderId || ""))
const { track } = useAnalytics()

const { customerEmail } = storeToRefs(useCustomerStore())

if (!orderId.value) {
    throw new Error("Missing orderId")
}

// The browser that placed the order has access through its order-access cookie; anyone else (another
// device, or a day later) confirms the checkout email first. Nothing about the order is in the URL.
const {
    data: orderRes,
    pending,
    error,
    refresh
} = await useApi<{ order: OrderDTO }>(() => `/api/orders/${encodeURIComponent(orderId.value)}`, {
    method: "GET",
    credentials: "include"
})
const needsEmailConfirmation = computed<boolean>(() => error.value?.statusCode === 403)

const order = computed<OrderDTO | null>(() => orderRes.value?.order ?? null)
const currencyCode = computed<string>(() => order.value?.currency_code ?? DEFAULT_CURENCY)
const invoiceDownloadUrl = computed<string>(() => {
    if (!order.value?.id) {
        return ""
    }

    return getOrderInvoicePath(order.value.id)
})
const orderDate = computed<string>(() => formatDate(order.value?.created_at))
const shippingMethod = computed<NonNullable<OrderDTO["shipping_methods"]>[number] | null>(() => order.value?.shipping_methods?.[0] ?? null)
const orderItems = computed<NonNullable<OrderDTO["items"]>>(() => order.value?.items ?? [])
const orderEmail = computed<string>(() => order.value?.email || customerEmail.value || "")
const supportFacts = computed<OrderSupportFact[]>(() => [
    {
        label: t("orders.orderStatus"),
        value: formatStorefrontOrderStatus(order.value, t)
    },
    {
        label: t("checkout.payment.payment"),
        value: formatPaymentStatus(order.value?.payment_status, t)
    },
    {
        label: t("orders.completed.datePlaced"),
        value: orderDate.value || t("orders.completed.unavailable")
    }
])

const totals = computed<{ label: string; value: string; tone?: "discount" }[]>(() => {
    const current = order.value
    if (!current) {
        return []
    }

    const discount = Number(current.discount_total || 0)
    return [
        { label: t("cart.subtotal"), value: formatPrice(Number(current.subtotal || 0), currencyCode.value) },
        ...(discount > 0 ? [{ label: t("cart.discount"), value: `−${formatPrice(discount, currencyCode.value)}`, tone: "discount" as const }] : []),
        { label: t("cart.shipping"), value: formatPrice(Number(current.shipping_total || 0), currencyCode.value) },
        { label: t("orders.tax"), value: formatPrice(Number(current.tax_total || 0), currencyCode.value) },
        ...getCreditRows(current).map(({ labelKey, amount }) => ({
            label: t(labelKey),
            value: `−${formatPrice(amount, currencyCode.value)}`,
            tone: "discount" as const
        }))
    ]
})

// The purchase is sent once per order in this tab, so reloading the confirmation page does not repeat it.
watch(
    order,
    (currentOrder) => {
        if (!currentOrder || import.meta.server) {
            return
        }

        const sentKey = `ga-purchase:${currentOrder.id}`
        let alreadySent = false

        try {
            alreadySent = sessionStorage.getItem(sentKey) !== null
        } catch {
            // Storage blocked: GA's own transaction ID check still drops a repeat.
        }

        if (alreadySent || !track("purchase", purchaseParams(currentOrder, DEFAULT_CURENCY))) {
            return
        }

        try {
            sessionStorage.setItem(sentKey, "1")
        } catch {
            // As above.
        }
    },
    { immediate: true }
)

function formatAddressLines(address: OrderAddress): string[] {
    if (!address) {
        return [t("orders.completed.detailsUnavailable")]
    }

    const cityLine = [address.city, address.province].filter(Boolean).join(", ")

    return [
        [address.first_name, address.last_name].filter(Boolean).join(" "),
        address.address_1,
        address.address_2,
        cityLine,
        address.postal_code,
        countryName(address.country_code, address.country?.display_name)
    ].filter((value): value is string => Boolean(value))
}
</script>

<template>
    <div class="bg-surface-soft pb-16">
        <div class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <div v-if="pending" role="status">
                <span class="sr-only">{{ $t("orders.completed.loading") }}</span>
                <div class="grid gap-3" aria-hidden="true">
                    <div class="h-12 w-12 animate-pulse rounded-full bg-slate-200"></div>
                    <div class="h-9 w-72 max-w-full animate-pulse rounded bg-slate-200"></div>
                    <div class="h-5 w-96 max-w-full animate-pulse rounded bg-slate-200"></div>
                </div>
                <div class="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]" aria-hidden="true">
                    <div class="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white"></div>
                    <div class="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white"></div>
                </div>
            </div>

            <section v-else-if="needsEmailConfirmation" class="max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8" aria-labelledby="order-access-title">
                <h1 id="order-access-title" class="text-2xl font-bold tracking-tight text-ink-primary">{{ $t("orders.completed.confirmEmailTitle") }}</h1>
                <p class="mt-2 text-sm leading-6 text-ink-muted">
                    {{ $t("orders.completed.confirmEmailText") }}
                </p>
                <OrderAccessForm :order-id="orderId" @verified="refresh()" />
            </section>

            <section v-else-if="error || !order" class="max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8" aria-labelledby="order-error-title">
                <h1 id="order-error-title" class="text-2xl font-bold tracking-tight text-ink-primary">{{ $t("orders.loadFailed") }}</h1>
                <p class="mt-2 text-sm leading-6 text-ink-muted">
                    {{ $t("orders.completed.loadFailedText") }}
                </p>
                <div class="mt-5 flex flex-wrap gap-3">
                    <NuxtLinkLocale to="/order-status" class="ui-btn-accent px-6">{{ $t("orders.findOrder") }}</NuxtLinkLocale>
                    <NuxtLinkLocale to="/" class="ui-btn-secondary px-6">{{ $t("cart.continue") }}</NuxtLinkLocale>
                </div>
            </section>

            <template v-else>
                <header class="mb-6 grid gap-2 sm:mb-8">
                    <span class="inline-flex h-11 w-11 items-center justify-center rounded-full bg-success-100 text-success-700" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" class="h-6 w-6" stroke="currentColor" stroke-width="2.2">
                            <path d="m5 12.5 4.2 4.2L19 7" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                    </span>
                    <h1 class="text-3xl leading-tight font-bold tracking-tight text-ink-primary sm:text-4xl">{{ $t("orders.completed.title", { number: order.display_id }) }}</h1>
                    <p class="max-w-2xl text-base leading-7 text-ink-muted">
                        {{ $t("orders.completed.thanks") }}
                        <i18n-t v-if="orderEmail" keypath="orders.completed.confirmationSent" scope="global">
                            <template #email><span class="font-semibold break-all text-ink-primary">{{ orderEmail }}</span></template>
                        </i18n-t>
                    </p>
                    <div class="mt-3 flex flex-wrap gap-3">
                        <NuxtLinkLocale to="/" class="ui-btn-accent px-6">{{ $t("cart.continue") }}</NuxtLinkLocale>
                        <NuxtLinkLocale :to="getOrderStatusPath(order.id)" class="ui-btn-secondary px-6">{{ $t("orders.track") }}</NuxtLinkLocale>
                        <a v-if="invoiceDownloadUrl" :href="invoiceDownloadUrl" class="ui-btn-secondary px-6">{{ $t("orders.completed.downloadInvoicePdf") }}</a>
                    </div>
                </header>

                <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_24rem]">
                    <div class="grid min-w-0 gap-6">
                        <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="order-items-title">
                            <h2 id="order-items-title" class="text-lg font-bold text-ink-primary">
                                {{ $t("orders.items") }} <span class="font-normal text-ink-subtle">({{ orderItems.length }})</span>
                            </h2>
                            <ul class="mt-4 divide-y divide-slate-200">
                                <li v-for="item in orderItems" :key="item.id" class="flex gap-3 py-4 first:pt-0 last:pb-0 sm:gap-4">
                                    <img
                                        :src="item.thumbnail || '/images/placeholder.png'"
                                        alt=""
                                        width="80"
                                        height="80"
                                        class="h-20 w-20 shrink-0 rounded-xl border border-slate-200 bg-surface-soft object-cover"
                                        loading="lazy"
                                    />
                                    <div class="min-w-0 flex-1 text-sm">
                                        <p class="font-semibold text-ink-primary sm:text-base">{{ item.product_title }}</p>
                                        <p v-if="item.variant_title" class="mt-0.5 text-ink-muted">{{ item.variant_title }}</p>
                                        <p class="mt-0.5 text-ink-subtle">
                                            {{ item.quantity }} × {{ formatPrice(Number(item.unit_price || 0), currencyCode) }}
                                        </p>
                                    </div>
                                    <p class="shrink-0 text-sm font-bold text-ink-primary sm:text-base">
                                        {{ formatPrice(Number(item.total ?? item.unit_price ?? 0), currencyCode) }}
                                    </p>
                                </li>
                            </ul>
                        </section>

                        <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="order-delivery-title">
                            <h2 id="order-delivery-title" class="text-lg font-bold text-ink-primary">{{ $t("orders.completed.deliveryAndBilling") }}</h2>
                            <dl class="mt-4 grid gap-5 text-sm sm:grid-cols-2">
                                <div>
                                    <dt class="font-semibold text-ink-primary">{{ $t("orders.shippingAddress") }}</dt>
                                    <dd class="mt-1 grid text-ink-muted">
                                        <span v-for="line in formatAddressLines(order.shipping_address)" :key="`shipping-${line}`">{{ line }}</span>
                                    </dd>
                                </div>
                                <div>
                                    <dt class="font-semibold text-ink-primary">{{ $t("checkout.address.billing") }}</dt>
                                    <dd class="mt-1 grid text-ink-muted">
                                        <span v-for="line in formatAddressLines(order.billing_address)" :key="`billing-${line}`">{{ line }}</span>
                                    </dd>
                                </div>
                                <div>
                                    <dt class="font-semibold text-ink-primary">{{ $t("checkout.payment.shippingMethod") }}</dt>
                                    <dd class="mt-1 text-ink-muted">{{ shippingMethod?.name || $t("orders.notAvailable") }}</dd>
                                </div>
                                <div v-if="orderEmail">
                                    <dt class="font-semibold text-ink-primary">{{ $t("orders.completed.contactEmail") }}</dt>
                                    <dd class="mt-1 break-all text-ink-muted">{{ orderEmail }}</dd>
                                </div>
                            </dl>
                        </section>
                    </div>

                    <aside class="grid gap-6">
                        <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="order-summary-title">
                            <h2 id="order-summary-title" class="text-lg font-bold text-ink-primary">{{ $t("cart.summary") }}</h2>
                            <dl class="mt-4 grid gap-2.5 text-sm">
                                <div v-for="row in totals" :key="row.label" class="flex items-center justify-between gap-3">
                                    <dt class="text-ink-muted">{{ row.label }}</dt>
                                    <dd class="font-semibold" :class="row.tone === 'discount' ? 'text-success-700' : 'text-ink-primary'">{{ row.value }}</dd>
                                </div>
                                <div class="mt-1.5 flex items-center justify-between gap-3 border-t border-slate-200 pt-3.5">
                                    <dt class="text-base font-bold text-ink-primary">{{ $t("cart.total") }}</dt>
                                    <dd class="text-xl font-bold text-ink-primary">{{ formatPrice(Number(order.total || 0), currencyCode) }}</dd>
                                </div>
                                <div class="flex items-center justify-between gap-3">
                                    <dt class="text-ink-muted">{{ $t("orders.status.paid") }}</dt>
                                    <dd class="font-semibold text-ink-primary">{{ formatPrice(Number(order.summary?.paid_total || 0), currencyCode) }}</dd>
                                </div>
                            </dl>

                            <dl class="mt-5 grid gap-2.5 border-t border-slate-200 pt-4 text-sm">
                                <div v-for="fact in supportFacts" :key="fact.label" class="flex items-center justify-between gap-3">
                                    <dt class="text-ink-muted">{{ fact.label }}</dt>
                                    <dd class="text-right font-semibold text-ink-primary">{{ fact.value }}</dd>
                                </div>
                            </dl>

                            <NuxtLinkLocale to="/account/orders" class="mt-5 inline-block text-sm font-semibold text-ink-primary underline underline-offset-2 hover:text-accent-900">
                                {{ $t("orders.completed.viewOrders") }}
                            </NuxtLinkLocale>
                        </section>
                    </aside>
                </div>
            </template>
        </div>
    </div>
</template>
