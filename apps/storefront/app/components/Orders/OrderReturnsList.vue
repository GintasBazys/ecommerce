<script setup lang="ts">
import type { OrderReturnStatus } from "~~/shared/returns"

import BaseButton from "~/components/Shared/BaseButton.vue"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { useSnackbar } from "~/composables/shared/useSnackbar"
import { formatDate } from "~/utils/formatDate"

const { $api } = useNuxtApp()

// The customer's return requests on one order and where each one stands, newest first.
const { orderId, returns } = defineProps<{ orderId: string; returns: OrderReturnStatus[] }>()
const emit = defineEmits<{ changed: [] }>()

type ReturnView = { tone: string; title: string; detail: string }
type ReturnRow = { entry: OrderReturnStatus; view: ReturnView; itemCount: number }

const { showSnackbar } = useSnackbar()
const { t } = useI18n()
const { apiErrorMessage } = useApiErrorMessage()
const cancelingId = ref<string>("")

function describe(entry: OrderReturnStatus): ReturnView {
    if (entry.status === "canceled") {
        if (entry.declined_at) {
            return { tone: "bg-danger-50 text-danger-700", title: t("orders.returns.declined"), detail: entry.decline_reason || t("orders.returns.declinedText") }
        }

        return {
            tone: "bg-slate-100 text-ink-secondary",
            title: t("orders.status.canceled"),
            detail: entry.canceled_by_customer ? t("orders.returns.canceledByYou") : t("orders.returns.canceledOn", { date: formatDate(entry.canceled_at) })
        }
    }

    if (entry.status === "received" || entry.status === "partially_received") {
        return {
            tone: "bg-success-50 text-success-800",
            title: entry.status === "received" ? t("orders.returns.received") : t("orders.returns.partlyReceived"),
            detail: t("orders.returns.receivedText", { date: formatDate(entry.received_at) })
        }
    }

    if (entry.label_sent_at) {
        return {
            tone: "bg-sky-50 text-sky-800",
            title: t("orders.returns.labelSent"),
            detail: t("orders.returns.labelSentText", { sent: formatDate(entry.label_sent_at), shipBy: formatDate(entry.ship_by) })
        }
    }

    return {
        tone: "bg-accent-50 text-accent-900",
        title: t("orders.returns.requested"),
        detail: t("orders.returns.requestedText")
    }
}

const rows = computed<ReturnRow[]>(() =>
    returns.map((entry) => ({ entry, view: describe(entry), itemCount: entry.items.reduce((sum, item) => sum + item.quantity, 0) }))
)

async function cancel(entry: OrderReturnStatus): Promise<void> {
    if (!window.confirm(t("orders.returns.cancelConfirm"))) {
        return
    }

    cancelingId.value = entry.id

    try {
        await $api(`/api/orders/${encodeURIComponent(orderId)}/returns/${encodeURIComponent(entry.id)}/cancel`, {
            method: "POST",
            credentials: "include"
        })
        showSnackbar(t("orders.returns.canceledSnackbar"), "success")
        emit("changed")
    } catch (error) {
        showSnackbar(apiErrorMessage(error, t("orders.returns.cancelFailed")), "error")
        // It may have failed because the label was sent since the page loaded: show where the return stands now.
        emit("changed")
    } finally {
        cancelingId.value = ""
    }
}
</script>

<template>
    <section v-if="returns.length" class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="order-returns-heading">
        <h2 id="order-returns-heading" class="text-lg font-bold text-ink-primary">{{ $t("orders.returns.title") }}</h2>
        <ul class="mt-2 divide-y divide-slate-200">
            <li v-for="{ entry, view, itemCount } in rows" :key="entry.id" class="grid gap-2 py-4 last:pb-0">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <p class="font-semibold text-ink-primary">
                        {{ entry.display_id ? $t("orders.returns.number", { number: entry.display_id }) : $t("orders.returns.return") }}
                        <span class="font-normal text-ink-muted">
                            · {{ $t("checkout.summary.items", itemCount) }} · {{ $t("orders.returns.requestedOn", { date: formatDate(entry.requested_at) }) }}
                        </span>
                    </p>
                    <span class="rounded-full px-3 py-1 text-sm font-semibold" :class="view.tone">{{ view.title }}</span>
                </div>
                <p class="text-sm leading-6 text-ink-muted">{{ view.detail }}</p>
                <div v-if="entry.status === 'requested'" class="flex flex-wrap gap-3">
                    <a v-if="entry.label_url" :href="entry.label_url" target="_blank" rel="noopener" class="ui-btn-secondary bg-white px-5">
                        {{ $t("orders.returns.downloadLabel") }}
                    </a>
                    <BaseButton
                        v-if="!entry.label_sent_at"
                        variant="plain"
                        class="min-h-11 rounded-lg px-2 text-sm font-semibold text-ink-primary underline-offset-2 hover:underline"
                        :loading="cancelingId === entry.id"
                        @click="cancel(entry)"
                    >
                        {{ $t("orders.returns.cancel") }}
                    </BaseButton>
                </div>
            </li>
        </ul>
    </section>
</template>
