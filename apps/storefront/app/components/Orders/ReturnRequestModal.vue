<script setup lang="ts">
import type { SelectOption } from "~/types/forms"
import type { OrderReturnsResponse, ReturnableItem, ReturnRequestBody, ReturnRequestResponse } from "~~/shared/returns"

import AlertMessage from "~/components/Shared/AlertMessage.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseModal from "~/components/Shared/BaseModal.vue"
import BaseSelect from "~/components/Shared/BaseSelect.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { useSnackbar } from "~/composables/shared/useSnackbar"
import { focusFirstInvalidField } from "~/utils/focusFirstInvalidField"
import { formatDate } from "~/utils/formatDate"
import { getApiErrorMessage } from "~~/shared/api-errors"
import { MAX_RETURN_NOTE_LENGTH, RETURN_SHIP_BY_DAYS, RETURN_WINDOW_DAYS } from "~~/shared/returns"

// The signed-in customer picks delivered items to send back. The request shows in the Medusa admin,
// where staff review it and email the return label (see /returns).
const model = defineModel<boolean>({ default: false })
const { orderId } = defineProps<{ orderId: string }>()
const emit = defineEmits<{ requested: [] }>()

type ItemChoice = { selected: boolean; quantity: number; reasonId: string; note: string }

const titleId = useId()
const descriptionId = useId()
const { showSnackbar } = useSnackbar()

const loading = ref<boolean>(false)
const loadError = ref<string>("")
const submitting = ref<boolean>(false)
const submitError = ref<string>("")
const showErrors = ref<boolean>(false)
const data = ref<OrderReturnsResponse | null>(null)
const choices = ref<Record<string, ItemChoice>>({})

const returnableItems = computed<ReturnableItem[]>(() => data.value?.items.filter((item) => item.returnable_quantity > 0) ?? [])
const otherItems = computed<ReturnableItem[]>(() => data.value?.items.filter((item) => item.returnable_quantity === 0) ?? [])
const reasonOptions = computed<SelectOption[]>(() => [
    { value: "", label: "Choose a reason", disabled: true },
    ...(data.value?.reasons.map((reason) => ({ value: reason.id, label: reason.label })) ?? [])
])
const selectedIds = computed<string[]>(() => returnableItems.value.filter((item) => choices.value[item.id]?.selected).map((item) => item.id))

function quantityOptions(item: ReturnableItem): SelectOption[] {
    return Array.from({ length: item.returnable_quantity }, (_, index) => ({ value: index + 1, label: String(index + 1) }))
}

// Why an item can't be returned now, shown under it.
function unavailableReason(item: ReturnableItem): string {
    if (item.final_sale) {
        return "Final sale, can't be returned"
    }

    if (!item.window_ends_at) {
        return "Not shipped yet"
    }

    if (new Date(item.window_ends_at).getTime() < Date.now()) {
        return `Return window closed on ${formatDate(item.window_ends_at)}`
    }

    return item.requested_quantity ? "Return already requested" : "Already returned"
}

function reasonMissing(id: string): boolean {
    return showErrors.value && !choices.value[id]?.reasonId
}

async function load(): Promise<void> {
    loading.value = true
    loadError.value = ""
    submitError.value = ""
    showErrors.value = false

    try {
        const response = await $fetch<OrderReturnsResponse>(`/api/orders/${encodeURIComponent(orderId)}/returns`, { credentials: "include" })
        data.value = response

        choices.value = Object.fromEntries(response.items.map((item) => [item.id, { selected: false, quantity: 1, reasonId: "", note: "" }]))
    } catch (error) {
        loadError.value = getApiErrorMessage(error, "We could not load the items you can return. Please try again.")
    } finally {
        loading.value = false
    }
}

watch(model, (open) => {
    if (open) {
        void load()
    }
}, { immediate: true })

async function submit(event: Event): Promise<void> {
    const form = event.currentTarget
    submitError.value = ""
    showErrors.value = true

    if (!selectedIds.value.length) {
        submitError.value = "Choose at least one item to return."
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
        await $fetch<ReturnRequestResponse>(`/api/orders/${encodeURIComponent(orderId)}/returns`, {
            method: "POST",
            body,
            credentials: "include"
        })
        showSnackbar("Return requested. We'll email your return label once we've reviewed it.", "success", 7000)
        model.value = false
        emit("requested")
    } catch (error) {
        submitError.value = getApiErrorMessage(error, "We could not request the return. Please try again.")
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
        close-label="Close return request"
        mobile-mode="sheet"
        size="lg"
        content-class="px-5 pt-5 pb-5 sm:px-7 sm:pt-6 sm:pb-6"
    >
        <div class="pr-12">
            <h2 :id="titleId" class="text-xl font-bold text-slate-950 sm:text-2xl">Request a return</h2>
            <p :id="descriptionId" class="mt-1 text-sm leading-6 text-slate-600">
                Choose the items to send back. You can return unused items within {{ RETURN_WINDOW_DAYS }} days of delivery. We'll email
                your return label once we've reviewed the request; then send the parcel within {{ RETURN_SHIP_BY_DAYS }} days.
                <NuxtLink to="/returns" class="font-semibold text-slate-950 underline underline-offset-2">Return policy</NuxtLink>
            </p>
        </div>

        <div v-if="loading" class="mt-5 grid gap-3" role="status">
            <span class="sr-only">Loading items...</span>
            <div v-for="row in 2" :key="row" class="h-20 animate-pulse rounded-2xl bg-slate-100" aria-hidden="true"></div>
        </div>

        <div v-else-if="loadError" class="mt-5 grid justify-items-start gap-3">
            <AlertMessage>{{ loadError }}</AlertMessage>
            <BaseButton variant="secondary" @click="load">Try again</BaseButton>
        </div>

        <form v-else-if="data" class="mt-5 grid gap-4" novalidate @submit.prevent="submit">
            <p v-if="!returnableItems.length" class="text-sm leading-6 text-slate-600">
                No items from this order can be returned right now.
            </p>

            <fieldset v-else class="grid gap-3">
                <legend class="sr-only">Items to return</legend>
                <div
                    v-for="item in returnableItems"
                    :key="item.id"
                    class="rounded-2xl border p-4 transition"
                    :class="choices[item.id]?.selected ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200'"
                >
                    <label class="flex min-h-11 cursor-pointer items-center gap-3">
                        <input
                            v-model="choices[item.id]!.selected"
                            type="checkbox"
                            class="h-5 w-5 shrink-0 rounded accent-amber-600"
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
                            <span class="block font-semibold wrap-break-word text-slate-950">{{ item.title }}</span>
                            <span v-if="item.variant_title" class="block text-sm text-slate-600">{{ item.variant_title }}</span>
                            <span class="block text-xs text-slate-500">
                                Up to {{ item.returnable_quantity }} · Return by {{ formatDate(item.window_ends_at) }}
                            </span>
                        </span>
                    </label>

                    <div v-if="choices[item.id]?.selected" class="mt-4 grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
                        <label class="grid gap-1.5">
                            <span class="text-sm font-semibold text-slate-950">Quantity</span>
                            <BaseSelect v-model="choices[item.id]!.quantity" :options="quantityOptions(item)" :disabled="item.returnable_quantity === 1" />
                        </label>
                        <label class="grid gap-1.5">
                            <span class="text-sm font-semibold text-slate-950">Reason</span>
                            <BaseSelect
                                v-model="choices[item.id]!.reasonId"
                                :options="reasonOptions"
                                :aria-invalid="reasonMissing(item.id) ? 'true' : undefined"
                                :aria-describedby="reasonMissing(item.id) ? `return-reason-error-${item.id}` : undefined"
                                required
                            />
                            <span v-if="reasonMissing(item.id)" :id="`return-reason-error-${item.id}`" class="text-sm text-rose-700">
                                Choose a reason.
                            </span>
                        </label>
                        <label class="grid gap-1.5 sm:col-span-2">
                            <span class="text-sm font-semibold text-slate-950">Note <span class="font-normal text-slate-500">(optional)</span></span>
                            <textarea v-model="choices[item.id]!.note" rows="2" :maxlength="MAX_RETURN_NOTE_LENGTH" class="ui-field py-2"></textarea>
                        </label>
                    </div>
                </div>
            </fieldset>

            <div v-if="otherItems.length" class="grid gap-2">
                <h3 class="text-sm font-semibold text-slate-950">Not available for return</h3>
                <ul class="grid gap-1 text-sm text-slate-600">
                    <li v-for="item in otherItems" :key="item.id">
                        <span class="text-slate-950">{{ item.title }}</span>
                        <span v-if="item.variant_title"> ({{ item.variant_title }})</span>
                        – {{ unavailableReason(item) }}
                    </li>
                </ul>
            </div>

            <AlertMessage v-if="submitError">{{ submitError }}</AlertMessage>

            <div class="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
                <BaseButton type="button" variant="secondary" @click="model = false">Cancel</BaseButton>
                <BaseButton v-if="returnableItems.length" type="submit" variant="accent" class="px-6" :loading="submitting">
                    Request return
                </BaseButton>
            </div>
        </form>
    </BaseModal>
</template>
