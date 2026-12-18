<script setup lang="ts">
import type { SelectOption } from "~/types/forms"
import type { ReturnableItem, ReturnReason, ReturnRequestBody, ReturnRequestResponse } from "~~/shared/returns"

import AlertMessage from "~/components/Shared/AlertMessage.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseModal from "~/components/Shared/BaseModal.vue"
import BaseSelect from "~/components/Shared/BaseSelect.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { useSnackbar } from "~/composables/shared/useSnackbar"
import { focusFirstInvalidField } from "~/utils/focusFirstInvalidField"
import { formatDate } from "~/utils/formatDate"
import { MAX_RETURN_NOTE_LENGTH, RETURN_SHIP_BY_DAYS, RETURN_WINDOW_DAYS } from "~~/shared/returns"

const { $api } = useNuxtApp()

// The signed-in customer picks delivered items to send back. The request shows in the Medusa admin,
// where staff review it and email the return label (see /returns). The order page loads `items` and
// `reasons` (/api/orders/:id/returns); the server checks the request again.
const model = defineModel<boolean>({ default: false })
const { orderId, items, reasons } = defineProps<{ orderId: string; items: ReturnableItem[]; reasons: ReturnReason[] }>()
const emit = defineEmits<{ requested: [] }>()

type ItemChoice = { selected: boolean; quantity: number; reasonId: string; note: string }

const titleId = useId()
const descriptionId = useId()
const { showSnackbar } = useSnackbar()
const { t } = useI18n()
const { apiErrorMessage } = useApiErrorMessage()

const submitting = ref<boolean>(false)
const submitError = ref<string>("")
const showErrors = ref<boolean>(false)
const choices = ref<Record<string, ItemChoice>>({})

const returnableItems = computed<ReturnableItem[]>(() => items.filter((item) => item.returnable_quantity > 0))
const otherItems = computed<ReturnableItem[]>(() => items.filter((item) => item.returnable_quantity === 0))
const reasonOptions = computed<SelectOption[]>(() => [
    { value: "", label: t("orders.returns.chooseReasonOption"), disabled: true },
    ...reasons.map((reason) => ({ value: reason.id, label: reason.label }))
])
const selectedIds = computed<string[]>(() => returnableItems.value.filter((item) => choices.value[item.id]?.selected).map((item) => item.id))

function quantityOptions(item: ReturnableItem): SelectOption[] {
    return Array.from({ length: item.returnable_quantity }, (_, index) => ({ value: index + 1, label: String(index + 1) }))
}

// Why an item can't be returned now, shown under it.
function unavailableReason(item: ReturnableItem): string {
    if (item.final_sale) {
        return t("orders.returns.finalSale")
    }

    if (!item.window_ends_at) {
        return t("orders.returns.notShipped")
    }

    if (new Date(item.window_ends_at).getTime() < Date.now()) {
        return t("orders.returns.windowClosed", { date: formatDate(item.window_ends_at) })
    }

    return item.requested_quantity ? t("orders.returns.alreadyRequested") : t("orders.returns.alreadyReturned")
}

function reasonMissing(id: string): boolean {
    return showErrors.value && !choices.value[id]?.reasonId
}

// Each opening starts from a blank form.
function reset(): void {
    submitError.value = ""
    showErrors.value = false
    choices.value = Object.fromEntries(items.map((item) => [item.id, { selected: false, quantity: 1, reasonId: "", note: "" }]))
}

watch(model, (open) => {
    if (open) {
        reset()
    }
}, { immediate: true })

async function submit(event: Event): Promise<void> {
    const form = event.currentTarget
    submitError.value = ""
    showErrors.value = true

    if (!selectedIds.value.length) {
        submitError.value = t("orders.returns.chooseItem")
        return
    }

    if (selectedIds.value.some((id) => !choices.value[id]?.reasonId)) {
        await focusFirstInvalidField(form)
        return
    }

    const body: ReturnRequestBody = {
        items: selectedIds.value.map((id) => {
            const choice = choices.value[id] as ItemChoice
            const note = choice.note.trim()
            return { id, quantity: Number(choice.quantity), reason_id: choice.reasonId, ...(note ? { note } : {}) }
        })
    }

    submitting.value = true

    try {
        await $api<ReturnRequestResponse>(`/api/orders/${encodeURIComponent(orderId)}/returns`, {
            method: "POST",
            body,
            credentials: "include"
        })
        showSnackbar(t("orders.returns.requestedSnackbar"), "success", 7000)
        model.value = false
        emit("requested")
    } catch (error) {
        submitError.value = apiErrorMessage(error, t("orders.returns.requestFailed"))
    } finally {
        submitting.value = false
    }
}
</script>

<template>
    <BaseModal
        v-model="model"
        :title-id="titleId"
        :description-id="descriptionId"
        :close-label="$t('orders.returns.close')"
        mobile-mode="sheet"
        size="lg"
        content-class="px-5 pt-5 pb-5 sm:px-7 sm:pt-6 sm:pb-6"
    >
        <div class="pr-12">
            <h2 :id="titleId" class="text-xl font-bold text-ink-primary sm:text-2xl">{{ $t("orders.returns.request") }}</h2>
            <p :id="descriptionId" class="mt-1 text-sm leading-6 text-ink-muted">
                {{ $t("orders.returns.intro", { windowDays: RETURN_WINDOW_DAYS, shipByDays: RETURN_SHIP_BY_DAYS }) }}
                <NuxtLinkLocale to="/returns" class="font-semibold text-ink-primary underline underline-offset-2">{{ $t("orders.returns.policy") }}</NuxtLinkLocale>
            </p>
        </div>

        <form class="mt-5 grid gap-4" novalidate @submit.prevent="submit">
            <p v-if="!returnableItems.length" class="text-sm leading-6 text-ink-muted">
                {{ $t("orders.returns.noneReturnable") }}
            </p>

            <fieldset v-else class="grid gap-3">
                <legend class="sr-only">{{ $t("orders.returns.itemsToReturn") }}</legend>
                <div
                    v-for="item in returnableItems"
                    :key="item.id"
                    class="rounded-2xl border p-4 transition"
                    :class="choices[item.id]?.selected ? 'border-accent-300 bg-accent-50/40' : 'border-slate-200'"
                >
                    <label class="flex min-h-11 cursor-pointer items-center gap-3">
                        <input
                            v-model="choices[item.id]!.selected"
                            type="checkbox"
                            class="h-5 w-5 shrink-0 rounded accent-accent-600"
                            :data-autofocus="item.id === returnableItems[0]?.id ? '' : undefined"
                        />
                        <NuxtImage
                            :src="item.thumbnail || '/images/placeholder.png'"
                            alt=""
                            width="56"
                            height="56"
                            class="h-14 w-14 shrink-0 rounded-xl border border-slate-200 object-cover"
                        />
                        <span class="min-w-0">
                            <span class="block font-semibold wrap-break-word text-ink-primary">{{ item.title }}</span>
                            <span v-if="item.variant_title" class="block text-sm text-ink-muted">{{ item.variant_title }}</span>
                            <span class="block text-xs text-ink-subtle">
                                {{ $t("orders.returns.upTo", { quantity: item.returnable_quantity }) }} · {{ $t("orders.returns.returnBy", { date: formatDate(item.window_ends_at) }) }}
                            </span>
                        </span>
                    </label>

                    <div v-if="choices[item.id]?.selected" class="mt-4 grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
                        <label class="grid gap-1.5">
                            <span class="text-sm font-semibold text-ink-primary">{{ $t("orders.returns.quantity") }}<span class="sr-only"> {{ $t("orders.returns.forItem", { title: item.title }) }}</span></span>
                            <BaseSelect v-model="choices[item.id]!.quantity" :options="quantityOptions(item)" :disabled="item.returnable_quantity === 1" />
                        </label>
                        <label class="grid gap-1.5">
                            <span class="text-sm font-semibold text-ink-primary">{{ $t("orders.returns.reason") }}<span class="sr-only"> {{ $t("orders.returns.forItem", { title: item.title }) }}</span></span>
                            <BaseSelect
                                v-model="choices[item.id]!.reasonId"
                                :options="reasonOptions"
                                :aria-invalid="reasonMissing(item.id) ? 'true' : undefined"
                                :aria-describedby="reasonMissing(item.id) ? `return-reason-error-${item.id}` : undefined"
                                required
                            />
                            <span v-if="reasonMissing(item.id)" :id="`return-reason-error-${item.id}`" class="text-sm text-danger-700">
                                {{ $t("orders.returns.chooseReason") }}
                            </span>
                        </label>
                        <label class="grid gap-1.5 sm:col-span-2">
                            <span class="text-sm font-semibold text-ink-primary">
                                {{ $t("orders.returns.note") }}<span class="sr-only"> {{ $t("orders.returns.forItem", { title: item.title }) }}</span> <span class="font-normal text-ink-subtle">{{ $t("common.optionalSuffix") }}</span>
                            </span>
                            <textarea v-model="choices[item.id]!.note" rows="2" :maxlength="MAX_RETURN_NOTE_LENGTH" class="ui-field py-2"></textarea>
                        </label>
                    </div>
                </div>
            </fieldset>

            <div v-if="otherItems.length" class="grid gap-2">
                <h3 class="text-sm font-semibold text-ink-primary">{{ $t("orders.returns.notAvailable") }}</h3>
                <ul class="grid gap-1 text-sm text-ink-muted">
                    <li v-for="item in otherItems" :key="item.id">
                        <span class="text-ink-primary">{{ item.title }}</span>
                        <span v-if="item.variant_title"> ({{ item.variant_title }})</span>
                        – {{ unavailableReason(item) }}
                    </li>
                </ul>
            </div>

            <AlertMessage v-if="submitError">{{ submitError }}</AlertMessage>

            <div class="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
                <BaseButton type="button" variant="secondary" @click="model = false">{{ $t("common.cancel") }}</BaseButton>
                <BaseButton v-if="returnableItems.length" type="submit" variant="accent" class="px-6" :loading="submitting">
                    {{ $t("orders.returns.submit") }}
                </BaseButton>
            </div>
        </form>
    </BaseModal>
</template>
