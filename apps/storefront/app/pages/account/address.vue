<script setup lang="ts">
import type { CustomerAddressDTO } from "@medusajs/types"

import AddressCard from "~/components/Address/AddressCard.vue"
import AddressForm from "~/components/Address/AddressForm.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import AppPagination from "~/components/Shared/AppPagination.vue"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"

const { $api } = useNuxtApp()

const { t } = useI18n()
const { apiErrorMessage } = useApiErrorMessage()

definePageMeta({
    layout: "account",
    middleware: ["auth"]
})

const LIMIT = 12
const page = ref<number>(1)
const limit = ref<number>(LIMIT)
const offset = computed<number>(() => (page.value - 1) * limit.value)
const totalPages = computed<number>(() => Math.max(1, Math.ceil(totalCount.value / limit.value)))
// Shown while loading: as many cards as the last result had (or three), so the page keeps its height.
const skeletonCount = computed<number>(() => Math.min(LIMIT, Math.max(addresses.value.length, 3)))

// Addresses load on mount, so the server and the first client render both show the skeleton.
const loading = ref<boolean>(true)
const addresses = ref<CustomerAddressDTO[]>([])
const totalCount = ref<number>(0)
const error = ref<string | null>(null)
const showAdd = ref<boolean>(false)
const showEdit = ref<boolean>(false)
const editAddr = ref<Partial<CustomerAddressDTO>>({})
const deletingId = ref<string | null>(null)

async function fetchPage(): Promise<void> {
    loading.value = true
    error.value = null

    try {
        const response = await $api<{ addresses: CustomerAddressDTO[]; count: number }>("/api/account/get-addresses", {
            credentials: "include",
            query: {
                limit: limit.value,
                offset: offset.value
            }
        })

        addresses.value = response.addresses
        totalCount.value = response.count
    } catch (fetchError) {
        console.error(fetchError)
        error.value = apiErrorMessage(fetchError, t("account.address.loadFailed"))
    } finally {
        loading.value = false
    }
}

onMounted(fetchPage)
watch(page, fetchPage)

async function createAddress(payload: Partial<CustomerAddressDTO>): Promise<void> {
    try {
        error.value = null
        const { id: _id, customer_id: _customerId, created_at: _createdAt, updated_at: _updatedAt, ...body } = payload
        await $api("/api/account/create-address", { method: "POST", credentials: "include", body })
        await fetchPage()
        showAdd.value = false
    } catch {
        error.value = t("account.address.createFailed")
    }
}

async function updateAddress(payload: CustomerAddressDTO): Promise<void> {
    const { id, customer_id: _customerId, created_at: _createdAt, updated_at: _updatedAt, ...body } = payload

    try {
        error.value = null
        await $api(`/api/account/update-address/${id}`, { method: "POST", credentials: "include", body })
        await fetchPage()
        showEdit.value = false
    } catch {
        error.value = t("account.address.updateFailed")
    }
}

async function deleteAddress(id: string): Promise<void> {
    deletingId.value = id

    try {
        error.value = null
        await $api(`/api/account/delete-address/${id}`, { method: "DELETE", credentials: "include" })

        if (addresses.value.length === 1 && page.value > 1) {
            page.value -= 1
            return
        }

        await fetchPage()
    } catch {
        error.value = t("account.address.deleteFailed")
    } finally {
        deletingId.value = null
    }
}

function onEdit(address: CustomerAddressDTO): void {
    editAddr.value = { ...address }
    showEdit.value = true
}
</script>

<template>
    <div class="grid gap-5">
        <AlertMessage v-if="error" dismissible @dismiss="error = null">{{ error }}</AlertMessage>

        <ul v-if="loading" class="grid gap-3 sm:gap-4 sm:grid-cols-2 xl:grid-cols-3" role="status">
            <li class="sr-only">{{ $t("account.address.loading") }}</li>
            <li v-for="n in skeletonCount" :key="n" class="rounded-2xl border border-slate-200 bg-white p-4" aria-hidden="true">
                <div class="h-5 w-32 animate-pulse rounded bg-slate-200"></div>
                <div class="mt-2 grid gap-2">
                    <div class="h-4 w-4/5 animate-pulse rounded bg-slate-200"></div>
                    <div class="h-4 w-2/3 animate-pulse rounded bg-slate-200"></div>
                </div>
                <div class="mt-4 h-5 w-24 animate-pulse rounded bg-slate-200"></div>
            </li>
        </ul>

        <ul v-else class="grid gap-3 sm:gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <li v-for="address in addresses" :key="address.id">
                <AddressCard :address="address" :deleting="deletingId === address.id" @edit="onEdit" @delete="deleteAddress" />
            </li>
            <li>
                <button
                    type="button"
                    class="flex h-full min-h-24 w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-slate-300 bg-white p-4 text-sm font-semibold text-slate-800 transition hover:border-accent-400 hover:text-ink-primary focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden motion-reduce:transition-none"
                    @click="showAdd = true"
                >
                    <span class="text-2xl leading-none text-slate-400" aria-hidden="true">+</span>
                    {{ $t("address.add") }}
                </button>
            </li>
        </ul>

        <p v-if="!loading && !addresses.length && !error" class="text-sm text-ink-muted">{{ $t("account.address.empty") }}</p>

        <AppPagination v-model:page="page" :total-pages="totalPages" :label="$t('account.address.pages')" />

        <AddressForm v-model="showAdd" :title="$t('address.add')" :address="{}" @save="createAddress" />
        <AddressForm v-model="showEdit" :title="$t('address.edit')" :address="editAddr" @save="updateAddress" />
    </div>
</template>
