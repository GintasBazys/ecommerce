<script setup lang="ts">
import type { Customer } from "@/types/interfaces"

import BaseInput from "~/components/Forms/BaseInput.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { getApiErrorMessage } from "~~/shared/api-errors"

definePageMeta({
    layout: "account",
    middleware: ["auth"]
})

const customerStore = useCustomerStore()
const { customer } = storeToRefs(customerStore)

const customerData = reactive<Customer>({
    first_name: customer.value?.first_name ?? "",
    last_name: customer.value?.last_name ?? "",
    phone: customer.value?.phone ?? "",
    company_name: customer.value?.company_name ?? ""
})

const isSubmitting = ref<boolean>(false)
const feedback = reactive({
    visible: false,
    text: "",
    tone: "success" as "success" | "error"
})
const fieldErrors = reactive<Record<string, string>>({
    first_name: "",
    last_name: ""
})

function validateForm(): boolean {
    fieldErrors.first_name = customerData.first_name.trim() ? "" : "First name is required"
    fieldErrors.last_name = customerData.last_name.trim() ? "" : "Last name is required"

    return !fieldErrors.first_name && !fieldErrors.last_name
}

function clearFieldError(field: "first_name" | "last_name"): void {
    if (fieldErrors[field]) {
        fieldErrors[field] = ""
    }
}

async function onSubmit(): Promise<void> {
    feedback.visible = false

    if (!validateForm()) {
        feedback.text = "Please complete the required fields before saving."
        feedback.tone = "error"
        feedback.visible = true
        return
    }

    isSubmitting.value = true

    try {
        await $fetch("/api/account/update-customer", {
            method: "POST",
            body: customerData,
            credentials: "include"
        })

        customerStore.updateCustomerProfile(customerData)

        feedback.text = "Profile updated!"
        feedback.tone = "success"
        feedback.visible = true
    } catch (error: unknown) {
        feedback.text = getApiErrorMessage(error, "We couldn't update your profile. Please try again.")
        feedback.tone = "error"
        feedback.visible = true
    } finally {
        isSubmitting.value = false
    }
}
</script>

<template>
    <div class="grid max-w-3xl gap-6">
        <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="personal-details-heading">
            <h2 id="personal-details-heading" class="text-lg font-bold text-ink-primary">Personal details</h2>

            <AlertMessage
                v-if="feedback.visible"
                :tone="feedback.tone"
                class="mt-4"
                dismissible
                @dismiss="feedback.visible = false"
            >
                {{ feedback.text }}
            </AlertMessage>

            <form class="mt-4 grid gap-4" novalidate @submit.prevent="onSubmit">
                <div class="grid gap-4 sm:grid-cols-2">
                    <BaseInput
                        id="profile-first-name"
                        v-model="customerData.first_name"
                        label="First name"
                        type="text"
                        autocomplete="given-name"
                        :error="fieldErrors.first_name"
                        @input="clearFieldError('first_name')"
                    />
                    <BaseInput
                        id="profile-last-name"
                        v-model="customerData.last_name"
                        label="Last name"
                        type="text"
                        autocomplete="family-name"
                        :error="fieldErrors.last_name"
                        @input="clearFieldError('last_name')"
                    />
                    <BaseInput id="profile-phone" v-model="customerData.phone" label="Phone" optional type="tel" autocomplete="tel" />
                    <BaseInput id="profile-company" v-model="customerData.company_name" label="Company" optional type="text" autocomplete="organization" />
                </div>

                <div class="flex justify-end border-t border-slate-200 pt-4">
                    <BaseButton type="submit" variant="accent" class="px-6" :disabled="isSubmitting">
                        {{ isSubmitting ? "Saving..." : "Save changes" }}
                    </BaseButton>
                </div>
            </form>
        </section>

        <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="email-heading">
            <h2 id="email-heading" class="text-lg font-bold text-ink-primary">Email</h2>
            <p class="mt-2 text-sm font-semibold wrap-break-word text-ink-primary">{{ customer?.email }}</p>
            <p class="mt-1 text-sm leading-6 text-ink-muted">You sign in with this email, and order updates are sent to it. It cannot be changed here.</p>
        </section>
    </div>
</template>
