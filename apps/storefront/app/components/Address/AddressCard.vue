<script setup lang="ts">
import type { CustomerAddress } from "~/types/checkout"

import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseModal from "~/components/Shared/BaseModal.vue"

const { address, deleting = false } = defineProps<{
    address: CustomerAddress
    deleting?: boolean
}>()
const emit = defineEmits<{
    edit: [address: CustomerAddress]
    delete: [id: string]
}>()

const confirmOpen = ref<boolean>(false)
const confirmTitleId = useId()
const confirmDescriptionId = useId()

const recipientName = computed<string>(() => [address.first_name, address.last_name].filter(Boolean).join(" ") || "No name")
const addressLabel = computed<string>(() => address.address_name || recipientName.value)

type AddressRow = { label: string; value: string }

const streetLine = computed<string>(() => [address.address_1, address.address_2].filter(Boolean).join(", "))
const localityLine = computed<string>(() =>
    [[address.postal_code, address.city].filter(Boolean).join(" "), address.province, address.country_code?.toUpperCase()].filter(Boolean).join(", ")
)

// Every card shows the same labelled rows, so cards line up and it is clear what each value is
// and what can still be added.
const addressRows = computed<AddressRow[]>(() => [
    { label: "Company", value: address.company ?? "" },
    { label: "Street", value: streetLine.value },
    { label: "City", value: localityLine.value },
    { label: "Phone", value: address.phone ?? "" }
])

// The filled-in values only, for the delete confirmation.
const addressLines = computed<string[]>(() => [address.company, streetLine.value, localityLine.value].filter((line): line is string => Boolean(line)))

const defaultBadges = computed<string[]>(() => {
    const badges: string[] = []

    if (address.is_default_shipping) {
        badges.push("Default shipping")
    }

    if (address.is_default_billing) {
        badges.push("Default billing")
    }

    return badges
})

function confirmDelete(): void {
    confirmOpen.value = false
    emit("delete", address.id)
}
</script>

<template>
    <article class="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4">
        <div class="flex flex-wrap items-center gap-2">
            <h3 class="min-w-0 text-base font-bold wrap-break-word text-ink-primary">{{ recipientName }}</h3>
            <span v-if="address.address_name" class="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-ink-secondary">
                {{ address.address_name }}
            </span>
        </div>

        <address class="mt-2 not-italic">
            <dl class="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 text-sm leading-6">
                <template v-for="row in addressRows" :key="row.label">
                    <dt class="text-ink-subtle">{{ row.label }}</dt>
                    <dd class="wrap-break-word" :class="row.value ? 'text-slate-800' : 'text-slate-400'">{{ row.value || "Not added" }}</dd>
                </template>
            </dl>
        </address>

        <p v-if="!address.address_1" class="mt-2 text-sm text-danger-700">Address details are incomplete. Edit this address before using it at checkout.</p>

        <div class="mt-auto flex flex-wrap items-center justify-between gap-x-3 pt-2">
            <ul v-if="defaultBadges.length" class="flex flex-wrap gap-1.5" aria-label="Defaults">
                <li v-for="badge in defaultBadges" :key="badge" class="rounded-full bg-accent-50 px-2.5 py-0.5 text-xs font-semibold text-accent-900">
                    {{ badge }}
                </li>
            </ul>

            <div class="-mr-2 ml-auto flex">
                <button
                    type="button"
                    class="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-ink-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                    :aria-label="`Edit ${addressLabel}`"
                    @click="emit('edit', address)"
                >
                    Edit
                </button>
                <button
                    type="button"
                    class="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-danger-700 underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-danger-300 focus-visible:outline-hidden disabled:cursor-wait disabled:opacity-60"
                    :aria-label="`Delete ${addressLabel}`"
                    :disabled="deleting"
                    @click="confirmOpen = true"
                >
                    {{ deleting ? "Deleting..." : "Delete" }}
                </button>
            </div>
        </div>

        <BaseModal
            v-model="confirmOpen"
            :title-id="confirmTitleId"
            :description-id="confirmDescriptionId"
            close-label="Keep address"
            size="sm"
            content-class="p-5 sm:p-6"
        >
            <h2 :id="confirmTitleId" class="pr-12 text-xl font-bold text-ink-primary">Delete this address?</h2>
            <p :id="confirmDescriptionId" class="mt-2 text-sm leading-6 text-ink-muted">
                {{ [recipientName, ...addressLines].join(", ") }} will be removed from your saved addresses.
            </p>
            <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
                <BaseButton type="button" variant="secondary" data-autofocus @click="confirmOpen = false">Cancel</BaseButton>
                <button
                    type="button"
                    class="inline-flex min-h-11 items-center justify-center rounded-full bg-danger-700 px-5 text-sm font-semibold text-white transition hover:bg-danger-800 focus-visible:ring-2 focus-visible:ring-danger-300 focus-visible:outline-hidden"
                    @click="confirmDelete"
                >
                    Delete address
                </button>
            </div>
        </BaseModal>
    </article>
</template>
