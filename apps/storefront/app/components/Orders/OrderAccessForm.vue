<script setup lang="ts">
import type { TurnstileChallengeInstance } from "~/types/forms"

import BaseInput from "~/components/Forms/BaseInput.vue"
import TurnstileChallenge from "~/components/Forms/TurnstileChallenge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { useTurnstileSubmit } from "~/composables/shared/useTurnstileSubmit"
import { isValidEmail } from "~~/shared/validation"

const { $api } = useNuxtApp()

const { t } = useI18n()
const { apiErrorMessage } = useApiErrorMessage()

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
    error.value = isValidEmail(email.value) ? "" : t("validation.emailInvalid")
    if (error.value) {
        return
    }

    try {
        await submit(async (turnstileToken) => {
            await $api(`/api/orders/${encodeURIComponent(props.orderId)}/verify`, {
                method: "POST",
                body: { email: email.value, turnstileToken }
            })
            emit("verified")
        })
    } catch (cause: unknown) {
        error.value = apiErrorMessage(cause, t("orders.access.failed"))
    }
}
</script>

<template>
    <form class="mt-5 grid max-w-md gap-3" novalidate @submit.prevent="handleSubmit">
        <BaseInput id="order-access-email" v-model.trim="email" :label="$t('orders.access.email')" type="email" autocomplete="email" required :error="error" announce-error />

        <TurnstileChallenge ref="challenge" action="order_access" />

        <BaseButton type="submit" variant="primary" class="min-h-12" :disabled="pending">
            {{ pending ? $t("orders.checking") : $t("orders.access.submit") }}
        </BaseButton>
    </form>
</template>
