<script setup lang="ts">
import type { PublicOrderStatus } from "@/types/order-status"


import PublicOrderStatusTracker from "@/components/Orders/PublicOrderStatusTracker.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseSpinner from "~/components/Shared/BaseSpinner.vue"
import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import { useInfoPage } from "~/composables/shared/useInfoPage"
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"

const { $api } = useNuxtApp()


const { t } = useI18n()

const route = useRoute()
const orderId = ref<string>(String(route.query.orderId || ""))
const order = ref<PublicOrderStatus | null>(null)
const isLoading = ref<boolean>(false)
const errorMessage = ref<string>("")

const page = useInfoPage("orderStatus")
useInfoPageSeo(page)

async function lookupOrder(): Promise<void> {
    const normalizedOrderId = orderId.value.trim()

    order.value = null
    errorMessage.value = ""

    if (!/^order_[a-zA-Z0-9]+$/.test(normalizedOrderId)) {
        errorMessage.value = t("orders.lookup.invalidId")
        return
    }

    isLoading.value = true

    try {
        const response = await $api<{ order: PublicOrderStatus }>(`/api/orders/status/${encodeURIComponent(normalizedOrderId)}`)
        order.value = response.order
    } catch {
        errorMessage.value = t("orders.lookup.notFound")
    } finally {
        isLoading.value = false
    }
}
</script>

<template>
    <InfoPage :page="page">
        <InfoSection id="find-order" :title="$t('orders.findOrder')">
            <form novalidate @submit.prevent="lookupOrder">
                <label for="public-order-id" class="text-sm font-semibold text-ink-primary">{{ $t("orders.lookup.orderId") }}</label>
                <div class="mt-2 flex flex-col gap-3 sm:flex-row">
                    <input
                        id="public-order-id"
                        v-model="orderId"
                        type="text"
                        autocomplete="off"
                        spellcheck="false"
                        placeholder="order_…"
                        class="ui-field appearance-none rounded-full sm:w-auto sm:flex-1"
                        :aria-invalid="Boolean(errorMessage)"
                        :aria-describedby="errorMessage ? 'order-status-help order-status-error' : 'order-status-help'"
                    />
                    <BaseButton type="submit" variant="primary" class="min-h-12 px-6" :disabled="isLoading">
                        {{ isLoading ? $t("orders.checking") : $t("orders.track") }}
                    </BaseButton>
                </div>
                <p id="order-status-help" class="mt-2 text-sm text-ink-subtle">
                    {{ $t("orders.lookup.help") }}
                </p>
                <p v-if="errorMessage" id="order-status-error" class="mt-3 text-sm font-medium text-danger-700" role="alert">
                    {{ errorMessage }}
                </p>
            </form>
            <p class="mt-5 border-t border-slate-200 pt-4 text-sm text-ink-subtle">
                {{ $t("orders.lookup.privacy") }}
            </p>
        </InfoSection>

        <div v-if="isLoading" class="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-ink-muted" aria-live="polite">
            <BaseSpinner size="md" class="text-accent-500" />
            {{ $t("orders.lookup.checking") }}
        </div>

        <PublicOrderStatusTracker v-else-if="order" :order="order" />
    </InfoPage>
</template>
