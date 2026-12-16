<script setup lang="ts">
import type { InvoiceOrderDTO } from "~/types/orders"
import type { OrderReturnsResponse } from "~~/shared/returns"

import { formatFulfillmentStatus, formatPaymentStatus } from "@/enumerators/order"
import { formatDate } from "@/utils/formatDate"
import { formatPrice } from "@/utils/formatPrice"
import OrderReturnsList from "~/components/Orders/OrderReturnsList.vue"
import OrderStatusBadge from "~/components/Orders/OrderStatusBadge.vue"
import ReturnRequestModal from "~/components/Orders/ReturnRequestModal.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { getCreditRows } from "~/utils/cartCredits"
import { getOrderInvoicePath, getOrderStatusPath } from "~/utils/orderPaths"
import { toQuantity } from "~~/shared/returns"

const { t } = useI18n()

// One order in the signed-in account. The "Order #N" heading is the account layout's h1.
// `returns` (from /api/orders/:id/returns) lists the order's return requests and, once something has
// shipped, offers "Request a return".
const { order, pending = false, failed = false, returns = null } = defineProps<{
    order: InvoiceOrderDTO | null
    pending?: boolean
    failed?: boolean
    returns?: OrderReturnsResponse | null
}>()

const emit = defineEmits<{ returnsChanged: [] }>()

const returnModalOpen = ref<boolean>(false)

type OrderItem = NonNullable<InvoiceOrderDTO["items"]>[number]
type DetailQuantityKey = "return_requested_quantity" | "return_received_quantity"

function detailQuantity(item: OrderItem, key: DetailQuantityKey): number {
    return toQuantity(item.detail?.[key])
}

// Staff refund from the admin, after a return or as an adjustment; Medusa totals it per payment collection.
const refundedAmount = computed<number>(() =>
    (order?.payment_collections ?? []).reduce((sum, collection) => sum + (Number(collection.refunded_amount) || 0), 0)
)

// Items get a return window once they ship; the server lists none for a canceled order.
const canRequestReturn = computed<boolean>(() => Boolean(returns?.items.some((item) => item.window_ends_at)))

type SummaryRow = { label: string; amount: number }

function price(amount: number): string {
    return formatPrice(amount, order?.currency_code ?? "")
}

const shippingAddressLines = computed<string[]>(() => {
    const address = order?.shipping_address

    if (!address) {
        return []
    }

    return [
        [address.first_name, address.last_name].filter(Boolean).join(" "),
        address.company,
        address.address_1,
        address.address_2,
        [address.postal_code, address.city].filter(Boolean).join(" "),
        [address.province, address.country_code?.toUpperCase()].filter(Boolean).join(", "),
        address.phone
    ].filter((line): line is string => Boolean(line))
})

const summaryRows = computed<SummaryRow[]>(() => {
    if (!order) {
        return []
    }

    const rows: SummaryRow[] = [
        { label: t("cart.subtotal"), amount: Number(order.item_subtotal ?? order.subtotal ?? 0) },
        { label: t("cart.shipping"), amount: Number(order.shipping_total || 0) }
    ]
    const discount = Number(order.discount_total || 0)

    if (discount > 0) {
        rows.push({ label: t("cart.discount"), amount: -discount })
    }

    rows.push({ label: t("orders.tax"), amount: Number(order.tax_total || 0) })
    rows.push(...getCreditRows(order).map(({ kind, amount }) => ({ label: t(`cart.credits.${kind}`), amount: -amount })))
    return rows
})
</script>

<template>
    <div v-if="pending" class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start" role="status">
        <span class="sr-only">{{ $t("orders.loading") }}</span>
        <div class="grid gap-6" aria-hidden="true">
            <div class="flex flex-wrap gap-3">
                <div class="h-11 w-40 animate-pulse rounded-full bg-slate-200"></div>
                <div class="h-11 w-32 animate-pulse rounded-full bg-slate-200"></div>
            </div>
            <div class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <div v-for="row in 2" :key="row" class="flex gap-4 py-3">
                    <div class="h-16 w-16 shrink-0 animate-pulse rounded-xl bg-slate-200"></div>
                    <div class="grid flex-1 content-start gap-2">
                        <div class="h-4 w-2/3 animate-pulse rounded bg-slate-200"></div>
                        <div class="h-4 w-1/3 animate-pulse rounded bg-slate-200"></div>
                    </div>
                </div>
            </div>
        </div>
        <div class="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" aria-hidden="true"></div>
    </div>

    <div v-else-if="failed || !order" class="grid max-w-xl justify-items-start gap-4">
        <AlertMessage>{{ $t("orders.loadFailedAccount") }}</AlertMessage>
        <NuxtLinkLocale to="/account/orders" class="ui-btn-secondary px-6">{{ $t("orders.backToOrders") }}</NuxtLinkLocale>
    </div>

    <div v-else class="grid gap-6">
        <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <p class="flex flex-wrap items-center gap-3 text-sm text-ink-muted">
                <span>{{ $t("orders.placed", { date: formatDate(order.created_at) || $t("orders.dateUnavailable") }) }}</span>
                <OrderStatusBadge :order="order" />
            </p>
            <div class="flex flex-wrap gap-3">
                <a :href="getOrderInvoicePath(order.id)" class="ui-btn-accent px-5">{{ $t("orders.downloadInvoice") }}</a>
                <BaseButton v-if="canRequestReturn" variant="secondary" class="bg-white px-5" @click="returnModalOpen = true">
                    {{ $t("orders.returns.request") }}
                </BaseButton>
                <NuxtLinkLocale :to="getOrderStatusPath(order.id)" class="ui-btn-secondary bg-white px-5">{{ $t("orders.track") }}</NuxtLinkLocale>
                <NuxtLinkLocale
                    to="/account/orders"
                    class="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-ink-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                >
                    <span aria-hidden="true">←</span> {{ $t("orders.backToOrders") }}
                </NuxtLinkLocale>
            </div>
        </div>

        <div v-if="refundedAmount > 0" class="grid gap-3">
            <AlertMessage tone="success">
                <strong>{{ formatPaymentStatus(order.payment_status, t) }}:</strong>
                {{ $t("orders.refundedText", { amount: price(refundedAmount) }) }}
            </AlertMessage>
        </div>

        <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
            <div class="grid min-w-0 gap-6">
                <OrderReturnsList v-if="returns" :order-id="order.id" :returns="returns.returns" @changed="emit('returnsChanged')" />

                <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="order-items-heading">
                    <h2 id="order-items-heading" class="text-lg font-bold text-ink-primary">{{ $t("orders.items") }}</h2>
                    <ul class="mt-2 divide-y divide-slate-200">
                        <li v-for="item in order.items" :key="item.id" class="flex gap-4 py-4 last:pb-0">
                            <NuxtImage
                                :src="item.thumbnail || '/images/placeholder.png'"
                                alt=""
                                width="64"
                                height="64"
                                class="h-16 w-16 shrink-0 rounded-xl border border-slate-200 object-cover"
                            />
                            <div class="flex min-w-0 flex-1 flex-wrap justify-between gap-x-4 gap-y-1">
                                <div class="min-w-0">
                                    <p class="font-semibold wrap-break-word text-ink-primary">{{ item.product_title || item.title }}</p>
                                    <p v-if="item.variant_title" class="text-sm text-ink-muted">{{ item.variant_title }}</p>
                                    <p class="text-sm text-ink-muted">{{ item.quantity }} × {{ price(Number(item.unit_price || 0)) }}</p>
                                    <p v-if="detailQuantity(item, 'return_requested_quantity') > 0" class="text-sm font-medium text-accent-800">
                                        {{ $t("orders.returnRequestedQty", { quantity: detailQuantity(item, "return_requested_quantity") }) }}
                                    </p>
                                    <p v-if="detailQuantity(item, 'return_received_quantity') > 0" class="text-sm font-medium text-success-700">
                                        {{ $t("orders.returnedQty", { quantity: detailQuantity(item, "return_received_quantity") }) }}
                                    </p>
                                </div>
                                <p class="font-semibold text-ink-primary">{{ price(Number(item.total || 0)) }}</p>
                            </div>
                        </li>
                    </ul>
                </section>

                <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="order-details-heading">
                    <h2 id="order-details-heading" class="text-lg font-bold text-ink-primary">{{ $t("checkout.payment.title") }}</h2>
                    <dl class="mt-4 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                        <div>
                            <dt class="text-ink-muted">{{ $t("orders.shippingAddress") }}</dt>
                            <dd class="mt-1 text-ink-primary">
                                <span v-for="line in shippingAddressLines" :key="line" class="block wrap-break-word">{{ line }}</span>
                                <span v-if="!shippingAddressLines.length">{{ $t("orders.notAvailable") }}</span>
                            </dd>
                        </div>
                        <div class="grid content-start gap-4">
                            <div>
                                <dt class="text-ink-muted">{{ $t("common.email") }}</dt>
                                <dd class="mt-1 wrap-break-word text-ink-primary">{{ order.email }}</dd>
                            </div>
                            <div>
                                <dt class="text-ink-muted">{{ $t("checkout.payment.shippingMethod") }}</dt>
                                <dd class="mt-1 text-ink-primary">{{ order.shipping_methods?.[0]?.name || $t("orders.notAvailable") }}</dd>
                            </div>
                            <div>
                                <dt class="text-ink-muted">{{ $t("checkout.payment.payment") }}</dt>
                                <dd class="mt-1 text-ink-primary">{{ formatPaymentStatus(order.payment_status, t) }}</dd>
                            </div>
                            <div>
                                <dt class="text-ink-muted">{{ $t("orders.fulfillment") }}</dt>
                                <dd class="mt-1 text-ink-primary">{{ formatFulfillmentStatus(order.fulfillment_status, t) }}</dd>
                            </div>
                        </div>
                    </dl>
                </section>
            </div>

            <aside class="lg:sticky lg:top-6">
                <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="order-totals-heading">
                    <h2 id="order-totals-heading" class="text-lg font-bold text-ink-primary">{{ $t("orders.summary") }}</h2>
                    <dl class="mt-4 grid gap-3 text-sm">
                        <div v-for="row in summaryRows" :key="row.label" class="flex justify-between gap-4">
                            <dt class="text-ink-muted">{{ row.label }}</dt>
                            <dd class="text-ink-primary" :class="row.amount < 0 ? 'text-success-700' : ''">{{ price(row.amount) }}</dd>
                        </div>
                        <div class="flex justify-between gap-4 border-t border-slate-200 pt-3 text-base">
                            <dt class="font-bold text-ink-primary">{{ $t("cart.total") }}</dt>
                            <dd class="font-bold text-ink-primary">{{ price(Number(order.total || 0)) }}</dd>
                        </div>
                        <div v-if="refundedAmount > 0" class="flex justify-between gap-4">
                            <dt class="text-ink-muted">{{ $t("orders.status.refunded") }}</dt>
                            <dd class="text-success-700">{{ price(-refundedAmount) }}</dd>
                        </div>
                    </dl>
                </section>
            </aside>
        </div>

        <ReturnRequestModal
            v-if="returns && canRequestReturn"
            v-model="returnModalOpen"
            :order-id="order.id"
            :items="returns.items"
            :reasons="returns.reasons"
            @requested="emit('returnsChanged')"
        />
    </div>
</template>
