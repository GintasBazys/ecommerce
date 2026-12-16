<script setup lang="ts">
import type { CustomerAddressDTO } from "@medusajs/types"

const { t } = useI18n()

// A signed-in customer's saved addresses as radio cards; picking one emits its id.
defineProps<{
    addresses: CustomerAddressDTO[]
    name: string
}>()

const selectedId = defineModel<string>({ required: true })

function getTitle(address: CustomerAddressDTO): string {
    const name = [address.first_name, address.last_name].filter(Boolean).join(" ")
    return address.address_name || name || t("checkout.address.savedAddress")
}

function getLines(address: CustomerAddressDTO): string[] {
    const cityLine = [address.postal_code, address.city].filter(Boolean).join(" ")
    const regionLine = [address.province, address.country_code?.toUpperCase()].filter(Boolean).join(", ")

    return [address.address_1, address.address_2, cityLine, regionLine, address.phone].filter((line): line is string => Boolean(line))
}
</script>

<template>
    <div class="grid gap-3 sm:grid-cols-2">
        <label
            v-for="address in addresses"
            :key="address.id"
            class="flex cursor-pointer gap-3 rounded-xl border p-4 transition focus-within:ring-2 focus-within:ring-focus motion-reduce:transition-none"
            :class="selectedId === address.id ? 'border-slate-950 bg-surface-soft' : 'border-slate-200 hover:border-slate-400'"
        >
            <input
                type="radio"
                :name="name"
                class="mt-1 h-4 w-4 shrink-0 accent-slate-950"
                :value="address.id"
                :checked="selectedId === address.id"
                @change="selectedId = address.id"
            />
            <span class="grid gap-1 text-sm">
                <span class="font-semibold text-ink-primary">{{ getTitle(address) }}</span>
                <span class="grid text-ink-muted">
                    <span v-for="line in getLines(address)" :key="line">{{ line }}</span>
                </span>
            </span>
        </label>
    </div>
</template>
