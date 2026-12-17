<script setup lang="ts">
import type { TurnstileChallengeInstance } from "~/types/forms"

import BaseInput from "~/components/Forms/BaseInput.vue"
import TurnstileChallenge from "~/components/Forms/TurnstileChallenge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { useMedusaLocale } from "~/composables/shared/useMedusaLocale"
import { useTurnstileSubmit } from "~/composables/shared/useTurnstileSubmit"
import { getApiErrorStatus } from "~~/shared/api-errors"

const { t } = useI18n()
const { apiErrorMessage } = useApiErrorMessage()
// The alert email is written in the language it was asked for in.
const locale = useMedusaLocale()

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
            await $fetch("/api/restock-requests", {
                method: "POST",
                query: { locale },
                body: { variant_id: props.variantId, email: email.value.trim(), turnstileToken }
            })
            success.value = true
        })
    } catch (cause: unknown) {
        error.value = getApiErrorStatus(cause) === 409
            ? t("restock.maybeAvailable")
            : apiErrorMessage(cause, t("restock.failed"))
    }
}
</script>

<template>
    <div class="rounded-lg border border-slate-200 bg-surface-soft p-4">
        <p class="text-sm font-semibold text-ink-primary">{{ $t("restock.title", { variant: variantTitle }) }}</p>
        <p v-if="success" class="mt-3 text-sm text-ink-secondary" role="status">{{ $t("restock.success") }}</p>
        <form v-else class="mt-3 grid gap-3" @submit.prevent="submit">
            <BaseInput id="restock-email" v-model="email" :label="$t('common.emailAddress')" type="email" autocomplete="email" required maxlength="254" :error="error" announce-error />
            <TurnstileChallenge ref="challenge" action="restock" />
            <BaseButton type="submit" variant="accent" class="min-h-12 px-5" :loading="pending">{{ pending ? $t("common.submitting") : $t("restock.notifyMe") }}</BaseButton>
        </form>
    </div>
</template>
