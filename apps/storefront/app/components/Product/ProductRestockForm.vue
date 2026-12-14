<script setup lang="ts">
import type { TurnstileChallengeInstance } from "~/types/forms"

import TurnstileChallenge from "~/components/Forms/TurnstileChallenge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { useTurnstileSubmit } from "~/composables/shared/useTurnstileSubmit"
import { getApiErrorMessage, getApiErrorStatus } from "~~/shared/api-errors"

const props = defineProps<{ variantId: string; variantTitle: string; customerEmail?: string | null }>()
const challenge = useTemplateRef<TurnstileChallengeInstance>("challenge")
const email = ref(props.customerEmail || "")
const { pending, submit: submitWithTurnstile } = useTurnstileSubmit(challenge)
const success = ref(false)
const error = ref("")

watch(() => props.customerEmail, (current, previous) => {
    if (!current || !email.value || email.value === previous) {
        email.value = current || ""
    }
})

async function submit(): Promise<void> {
    error.value = ""
    try {
        await submitWithTurnstile(async (turnstileToken) => {
            await $fetch("/api/restock-requests", { method: "POST", body: { variant_id: props.variantId, email: email.value.trim(), turnstileToken } })
            success.value = true
        })
    } catch (cause: unknown) {
        error.value = getApiErrorStatus(cause) === 409
            ? "This option may be available now. Refresh the page to check."
            : getApiErrorMessage(cause, "We couldn't save your request. Please try again.")
    }
}
</script>

<template>
    <div class="rounded-lg border border-slate-200 bg-surface-soft p-4">
        <p class="text-sm font-semibold text-ink-primary">Notify me when {{ variantTitle }} is back in stock</p>
        <p v-if="success" class="mt-3 text-sm text-ink-secondary" role="status">You're on the list. We'll send one email when this option is available.</p>
        <form v-else class="mt-3 grid gap-3" @submit.prevent="submit">
            <label for="restock-email" class="text-sm font-medium text-ink-secondary">Email address</label>
            <input id="restock-email" v-model="email" type="email" autocomplete="email" required maxlength="254" :aria-invalid="error ? 'true' : undefined" :aria-describedby="error ? 'restock-email-error' : undefined" class="ui-field rounded-2xl" />
            <TurnstileChallenge ref="challenge" action="restock" />
            <p v-if="error" id="restock-email-error" class="text-sm text-danger-700" role="alert">{{ error }}</p>
            <BaseButton type="submit" variant="accent" class="min-h-12 px-5" :loading="pending">{{ pending ? "Submitting..." : "Notify me" }}</BaseButton>
        </form>
    </div>
</template>
