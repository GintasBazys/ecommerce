<script setup lang="ts">
import type { PublicOrderStatus } from "@/types/order-status"
import type { TrackingStep } from "~/types/orders"

import { formatFulfillmentStatus, formatPaymentStatus, formatStorefrontOrderStatus } from "@/enumerators/order"
import { formatDate } from "@/utils/formatDate"
import { getAccountOrderPath } from "~/utils/orderPaths"

const { t } = useI18n()

const props = defineProps<{
    order: PublicOrderStatus
}>()

const trackingSteps: TrackingStep[] = [
    {
        key: "received",
        label: t("orders.tracker.received"),
        description: t("orders.tracker.receivedText"),
        icon: "receipt"
    },
    {
        key: "payment",
        label: t("orders.tracker.payment"),
        description: t("orders.tracker.paymentText"),
        icon: "card"
    },
    {
        key: "preparing",
        label: t("orders.tracker.preparing"),
        description: t("orders.tracker.preparingText"),
        icon: "box"
    },
    {
        key: "shipped",
        label: t("orders.status.shipped"),
        description: t("orders.tracker.shippedText"),
        icon: "truck"
    },
    {
        key: "delivered",
        label: t("orders.status.delivered"),
        description: t("orders.tracker.deliveredText"),
        icon: "home"
    }
]

const displayOrderNumber = computed<string>(() => String(props.order.display_id || props.order.id))
const placedDate = computed<string>(() => formatDate(props.order.created_at))
const orderStatusLabel = computed<string>(() => formatStorefrontOrderStatus(props.order, t))
const paymentStatusLabel = computed<string>(() => formatPaymentStatus(props.order.payment_status, t))
const fulfillmentStatusLabel = computed<string>(() => formatFulfillmentStatus(props.order.fulfillment_status, t))
const isCanceled = computed<boolean>(() => props.order.status === "canceled" || props.order.fulfillment_status === "canceled")
const activeStepIndex = computed<number>(() => getActiveStepIndex(props.order))
// Returns are requested from the account; guests first create one with the email they ordered with.
const showReturnHint = computed<boolean>(() => !isCanceled.value && activeStepIndex.value >= 3)
const accountOrderPath = computed<string>(() => getAccountOrderPath(props.order.id))
const latestStatus = computed<string>(() => (isCanceled.value ? t("orders.tracker.canceled") : fulfillmentStatusLabel.value))

function getActiveStepIndex(order: PublicOrderStatus): number {
    if (order.status === "canceled" || order.fulfillment_status === "canceled") {
        return 0
    }

    if (order.fulfillment_status === "delivered") {
        return 4
    }

    if (["shipped", "partially_shipped", "partially_delivered"].includes(String(order.fulfillment_status))) {
        return 3
    }

    if (["fulfilled", "partially_fulfilled"].includes(String(order.fulfillment_status))) {
        return 2
    }

    if (["authorized", "captured", "partially_captured", "refunded", "partially_refunded"].includes(String(order.payment_status))) {
        return 1
    }

    return 0
}

function isStepComplete(index: number): boolean {
    return !isCanceled.value && index <= activeStepIndex.value
}
</script>

<template>
    <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7" aria-labelledby="order-tracker-heading">
        <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
                <h2 id="order-tracker-heading" class="text-xl font-bold tracking-tight text-ink-primary sm:text-2xl">{{ $t("orders.number", { number: displayOrderNumber }) }}</h2>
                <p class="mt-1 text-sm text-ink-muted">
                    {{ $t("orders.placed", { date: placedDate || $t("orders.dateUnavailable") }) }} · {{ order.shipping_method || $t("orders.tracker.shippingPending") }}
                </p>
            </div>
            <p
                class="rounded-full px-3 py-1 text-sm font-semibold"
                :class="isCanceled ? 'bg-danger-50 text-danger-700' : 'bg-accent-50 text-accent-900'"
                role="status"
            >
                {{ latestStatus }}
            </p>
        </div>

        <p v-if="isCanceled" class="mt-5 rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">
            {{ $t("orders.tracker.canceledText") }}
        </p>

        <ol class="mt-6 grid gap-4 md:grid-cols-5 md:gap-3" :aria-label="$t('orders.tracker.progress')">
            <li
                v-for="(step, index) in trackingSteps"
                :key="step.key"
                class="relative flex gap-3 md:block"
                :aria-current="!isCanceled && index === activeStepIndex ? 'step' : undefined"
            >
                <span
                    v-if="index < trackingSteps.length - 1"
                    class="absolute top-9 left-4 h-[calc(100%-1.25rem)] w-0.5 md:top-4 md:left-9 md:h-0.5 md:w-[calc(100%-1.75rem)]"
                    :class="isStepComplete(index + 1) ? 'bg-accent-500' : 'bg-slate-200'"
                    aria-hidden="true"
                ></span>
                <span
                    class="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border"
                    :class="isStepComplete(index) ? 'border-accent-500 bg-accent-500 text-ink-primary' : 'border-slate-200 bg-white text-slate-400'"
                >
                    <svg v-if="step.icon === 'receipt'" viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path d="M7 4h10v16l-2-1.2-2 1.2-2-1.2-2 1.2-2-1.2V4Z" stroke-linejoin="round" />
                        <path d="M9 8h6M9 12h6M9 16h3" stroke-linecap="round" />
                    </svg>
                    <svg v-else-if="step.icon === 'card'" viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path d="M4 7h16v10H4z" stroke-linejoin="round" />
                        <path d="M4 10h16M7 15h4" stroke-linecap="round" />
                    </svg>
                    <svg v-else-if="step.icon === 'box'" viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" stroke-linejoin="round" />
                        <path d="M4 7.5 12 12l8-4.5M12 12v9" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                    <svg v-else-if="step.icon === 'truck'" viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z" stroke-linejoin="round" />
                        <path d="M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />
                    </svg>
                    <svg v-else viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path d="m3 11 9-7 9 7" stroke-linecap="round" stroke-linejoin="round" />
                        <path d="M5 10v10h14V10M10 20v-6h4v6" stroke-linejoin="round" />
                    </svg>
                </span>
                <div class="pb-1 md:mt-3">
                    <p class="text-sm font-semibold" :class="isStepComplete(index) ? 'text-ink-primary' : 'text-ink-subtle'">
                        {{ step.label }}
                        <span class="sr-only">{{ isStepComplete(index) ? "(done)" : "(pending)" }}</span>
                    </p>
                    <p class="mt-0.5 text-xs leading-5 text-ink-subtle">{{ step.description }}</p>
                </div>
            </li>
        </ol>

        <dl class="mt-6 grid gap-3 border-t border-slate-200 pt-5 text-sm sm:grid-cols-3">
            <div>
                <dt class="text-ink-subtle">{{ $t("orders.orderStatus") }}</dt>
                <dd class="font-semibold text-ink-primary">{{ orderStatusLabel }}</dd>
            </div>
            <div>
                <dt class="text-ink-subtle">{{ $t("checkout.payment.payment") }}</dt>
                <dd class="font-semibold text-ink-primary">{{ paymentStatusLabel }}</dd>
            </div>
            <div>
                <dt class="text-ink-subtle">{{ $t("orders.fulfillment") }}</dt>
                <dd class="font-semibold text-ink-primary">{{ fulfillmentStatusLabel }}</dd>
            </div>
        </dl>

        <p v-if="showReturnHint" class="mt-5 border-t border-slate-200 pt-5 text-sm leading-6 text-ink-muted">
            <i18n-t keypath="orders.tracker.returnHint" scope="global">
                <template #signIn>
                    <NuxtLinkLocale :to="accountOrderPath" class="font-semibold text-ink-primary underline underline-offset-2">{{ $t("orders.tracker.signInToOpen") }}</NuxtLinkLocale>
                </template>
                <template #register>
                    <NuxtLinkLocale to="/register" class="font-semibold text-ink-primary underline underline-offset-2">{{ $t("orders.tracker.createAccount") }}</NuxtLinkLocale>
                </template>
            </i18n-t>
        </p>
    </section>
</template>
