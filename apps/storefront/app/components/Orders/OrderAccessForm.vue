<script setup lang="ts">
import type { TurnstileChallengeInstance } from "~/types/forms"

import BaseInput from "~/components/Forms/BaseInput.vue"
import TurnstileChallenge from "~/components/Forms/TurnstileChallenge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { useTurnstileSubmit } from "~/composables/shared/useTurnstileSubmit"
import { getApiErrorMessage } from "~~/shared/api-errors"
import { isValidEmail } from "~~/shared/validation"

// Shown when a guest opens an order without access (another device, or after access expired):
// confirming the checkout email unlocks the order for this browser.
const props = defineProps<{
    orderId: string
}>()

const emit = defineEmits<{
    verified: []
}>()

const challenge = useTemplateRef<TurnstileChallengeInstance>("challenge")
const { pending, submit } = useTurnstileSubmit(challenge)
const email = ref<string>("")
const error = ref<string>("")

async function handleSubmit(): Promise<void> {
    error.value = isValidEmail(email.value) ? "" : "Enter a valid email address"
    if (error.value) {
        return
    }

    try {
        await submit(async (turnstileToken) => {
            await $fetch(`/api/orders/${encodeURIComponent(props.orderId)}/verify`, {
                method: "POST",
                body: { email: email.value, turnstileToken }
            })
            emit("verified")
        })
    } catch (cause: unknown) {
        error.value = getApiErrorMessage(cause, "We couldn't check that email. Please try again.")
    }
}
</script>

<template>
    <form class="mt-5 grid max-w-md gap-3" novalidate @submit.prevent="handleSubmit">
        <BaseInput id="order-access-email" v-model.trim="email" label="Email used at checkout" type="email" autocomplete="email" required :error="error" announce-error />

        <TurnstileChallenge ref="challenge" action="order_access" />

        <BaseButton type="submit" variant="primary" class="min-h-12" :disabled="pending">
            {{ pending ? "Checking…" : "Show order details" }}
        </BaseButton>
    </form>
</template>
