<script setup lang="ts">
import type { PublicOrderStatus } from "@/types/order-status"

import PublicOrderStatusTracker from "@/components/Orders/PublicOrderStatusTracker.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"

const route = useRoute()
const orderId = ref<string>(String(route.query.orderId || ""))
const order = ref<PublicOrderStatus | null>(null)
const isLoading = ref<boolean>(false)
const errorMessage = ref<string>("")

useInfoPageSeo({
    title: "Track your order",
    description: "Check the delivery and payment status of your Medusa Commerce order with the order ID from your confirmation email.",
    path: "/order-status",
    breadcrumbLabel: "Order status"
})

async function lookupOrder(): Promise<void> {
    const normalizedOrderId = orderId.value.trim()

    order.value = null
    errorMessage.value = ""

    if (!/^order_[a-zA-Z0-9]+$/.test(normalizedOrderId)) {
        errorMessage.value = "Enter a valid order ID. It starts with order_."
        return
    }

    isLoading.value = true

    try {
        const response = await $fetch<{ order: PublicOrderStatus }>(`/api/orders/status/${encodeURIComponent(normalizedOrderId)}`)
        order.value = response.order
    } catch {
        errorMessage.value = "We could not find an order with this ID. Check the ID and try again."
    } finally {
        isLoading.value = false
    }
}
</script>

<template>
    <InfoPage
        title="Track your order"
        breadcrumb-label="Order status"
        intro="Enter the order ID from your confirmation email to see where your order is."
    >
        <InfoSection id="find-order" title="Find your order">
            <form novalidate @submit.prevent="lookupOrder">
                <label for="public-order-id" class="text-sm font-semibold text-slate-950">Order ID</label>
                <div class="mt-2 flex flex-col gap-3 sm:flex-row">
                    <input
                        id="public-order-id"
                        v-model="orderId"
                        type="text"
                        autocomplete="off"
                        spellcheck="false"
                        placeholder="order_…"
                        class="ui-input h-12 flex-1"
                        :aria-invalid="Boolean(errorMessage)"
                        :aria-describedby="errorMessage ? 'order-status-help order-status-error' : 'order-status-help'"
                    />
                    <BaseButton type="submit" variant="primary" class="min-h-12 px-6" :disabled="isLoading">
                        {{ isLoading ? "Checking…" : "Track order" }}
                    </BaseButton>
                </div>
                <p id="order-status-help" class="mt-2 text-sm text-slate-500">
                    You'll find it in your order confirmation email. Signed in? Your orders are also listed in your account.
                </p>
                <p v-if="errorMessage" id="order-status-error" class="mt-3 text-sm font-medium text-rose-700" role="alert">
                    {{ errorMessage }}
                </p>
            </form>
            <p class="mt-5 border-t border-slate-200 pt-4 text-sm text-slate-500">
                For your privacy, this page shows the order's status only, not its contents, address or payment details.
            </p>
        </InfoSection>

        <div v-if="isLoading" class="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600" aria-live="polite">
            <span class="inline-flex h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-amber-500" aria-hidden="true"></span>
            Checking order status…
        </div>

        <PublicOrderStatusTracker v-else-if="order" :order="order" />
    </InfoPage>
</template>
