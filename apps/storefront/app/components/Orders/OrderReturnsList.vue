<script setup lang="ts">
import type { OrderReturnStatus } from "~~/shared/returns"

import BaseButton from "~/components/Shared/BaseButton.vue"
import { useSnackbar } from "~/composables/shared/useSnackbar"
import { formatDate } from "~/utils/formatDate"
import { getApiErrorMessage } from "~~/shared/api-errors"

// The customer's return requests on one order and where each one stands, newest first.
const { orderId, returns } = defineProps<{ orderId: string; returns: OrderReturnStatus[] }>()
const emit = defineEmits<{ changed: [] }>()

type ReturnView = { tone: string; title: string; detail: string }
type ReturnRow = { entry: OrderReturnStatus; view: ReturnView; itemCount: number }

const { showSnackbar } = useSnackbar()
const cancelingId = ref<string>("")

function describe(entry: OrderReturnStatus): ReturnView {
    if (entry.status === "canceled") {
        if (entry.declined_at) {
            return { tone: "bg-danger-50 text-danger-700", title: "Declined", detail: entry.decline_reason || "We couldn't accept this request." }
        }

        return {
            tone: "bg-slate-100 text-ink-secondary",
            title: "Canceled",
            detail: entry.canceled_by_customer ? "You canceled this request." : `Canceled ${formatDate(entry.canceled_at)}.`
        }
    }

    if (entry.status === "received" || entry.status === "partially_received") {
        return {
            tone: "bg-success-50 text-success-800",
            title: entry.status === "received" ? "Received" : "Partly received",
            detail: `Arrived ${formatDate(entry.received_at)}. We refund your original payment method and email you.`
        }
    }

    if (entry.label_sent_at) {
        return {
            tone: "bg-sky-50 text-sky-800",
            title: "Label sent",
            detail: `We emailed your return label on ${formatDate(entry.label_sent_at)}. Please drop the parcel off by ${formatDate(entry.ship_by)}.`
        }
    }

    return {
        tone: "bg-accent-50 text-accent-900",
        title: "Requested",
        detail: "We're reviewing your request and will email your return label."
    }
}

const rows = computed<ReturnRow[]>(() =>
    returns.map((entry) => ({ entry, view: describe(entry), itemCount: entry.items.reduce((sum, item) => sum + item.quantity, 0) }))
)

async function cancel(entry: OrderReturnStatus): Promise<void> {
    if (!window.confirm("Cancel this return request? You can request a new one while the return window is open.")) {
        return
    }

    cancelingId.value = entry.id

    try {
        await $fetch(`/api/orders/${encodeURIComponent(orderId)}/returns/${encodeURIComponent(entry.id)}/cancel`, {
            method: "POST",
            credentials: "include"
        })
        showSnackbar("Return request canceled.", "success")
        emit("changed")
    } catch (error) {
        showSnackbar(getApiErrorMessage(error, "We could not cancel the return request. Please try again."), "error")
    } finally {
        cancelingId.value = ""
    }
}
</script>

<template>
    <section v-if="returns.length" class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="order-returns-heading">
        <h2 id="order-returns-heading" class="text-lg font-bold text-ink-primary">Returns</h2>
        <ul class="mt-2 divide-y divide-slate-200">
            <li v-for="{ entry, view, itemCount } in rows" :key="entry.id" class="grid gap-2 py-4 last:pb-0">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <p class="font-semibold text-ink-primary">
                        {{ entry.display_id ? `Return #${entry.display_id}` : "Return" }}
                        <span class="font-normal text-ink-muted">
                            · {{ itemCount }} {{ itemCount === 1 ? "item" : "items" }} · requested {{ formatDate(entry.requested_at) }}
                        </span>
                    </p>
                    <span class="rounded-full px-3 py-1 text-sm font-semibold" :class="view.tone">{{ view.title }}</span>
                </div>
                <p class="text-sm leading-6 text-ink-muted">{{ view.detail }}</p>
                <div v-if="entry.status === 'requested'" class="flex flex-wrap gap-3">
                    <a v-if="entry.label_url" :href="entry.label_url" target="_blank" rel="noopener" class="ui-btn-secondary bg-white px-5">
                        Download label
                    </a>
                    <BaseButton
                        variant="plain"
                        class="min-h-11 rounded-lg px-2 text-sm font-semibold text-ink-primary underline-offset-2 hover:underline"
                        :loading="cancelingId === entry.id"
                        @click="cancel(entry)"
                    >
                        Cancel request
                    </BaseButton>
                </div>
            </li>
        </ul>
    </section>
</template>
