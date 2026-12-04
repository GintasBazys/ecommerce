<script setup lang="ts">
import type { TurnstileWidgetInstance } from "~/types/forms"

import BaseButton from "~/components/Shared/BaseButton.vue"

const props = defineProps<{ variantId: string; variantTitle: string; customerEmail?: string | null }>()
const config = useRuntimeConfig()
const turnstileSiteKey = computed<string>(() => String(config.public.TURNSTILE_SITE_KEY || ""))
const turnstileWidget = useTemplateRef<TurnstileWidgetInstance>("turnstileWidget")
const turnstileResetKey = ref(0)
const email = ref(props.customerEmail || "")
const pending = ref(false)
const success = ref(false)
const error = ref("")

watch(() => props.customerEmail, (current, previous) => {
    if (!current || !email.value || email.value === previous) {
        email.value = current || ""
    }
})

async function submit(): Promise<void> {
    if (pending.value) {
        return
    }
    if (!turnstileSiteKey.value) {
        error.value = "Security verification is currently unavailable. Please try again later."
        return
    }
    pending.value = true
    error.value = ""
    let turnstileToken: string
    try {
        turnstileToken = await turnstileWidget.value?.execute() || ""
    } catch (cause: unknown) {
        error.value = cause instanceof Error ? cause.message : "Security verification failed. Please try again."
        pending.value = false
        return
    }
    try {
        await $fetch("/api/restock-requests", { method: "POST", body: { variant_id: props.variantId, email: email.value.trim(), turnstileToken } })
        success.value = true
    } catch (cause: unknown) {
        const status = typeof cause === "object" && cause !== null && "statusCode" in cause ? cause.statusCode : undefined
        error.value = status === 409
            ? "This option may be available now. Refresh the page to check."
            : "We couldn't save your request. Please check your email and try again."
        // Turnstile tokens are single use, so a retry needs a fresh challenge.
        turnstileResetKey.value += 1
    } finally {
        pending.value = false
    }
}
</script>

<template>
    <div class="rounded-card-sm mt-5 border border-slate-200 bg-slate-50 p-4">
        <p class="text-sm font-semibold text-slate-900">Notify me when {{ variantTitle }} is back in stock</p>
        <p v-if="success" class="mt-3 text-sm text-slate-700" role="status">You're on the list. We'll send one email when this option is available.</p>
        <form v-else class="mt-3 grid gap-3" @submit.prevent="submit">
            <label for="restock-email" class="text-sm font-medium text-slate-700">Email address</label>
            <input id="restock-email" v-model="email" type="email" autocomplete="email" required maxlength="254" :aria-invalid="error ? 'true' : undefined" :aria-describedby="error ? 'restock-email-error' : undefined" class="min-h-12 w-full rounded-card-sm border border-slate-300 bg-white px-3 text-slate-900 focus-visible:ring-2 focus-visible:ring-amber-300" />
            <FormsTurnstileWidget
                v-if="turnstileSiteKey"
                ref="turnstileWidget"
                :site-key="turnstileSiteKey"
                action="restock"
                appearance="execute"
                execution="execute"
                :reset-key="turnstileResetKey"
            />
            <p v-if="error" id="restock-email-error" class="text-sm text-rose-700" role="alert">{{ error }}</p>
            <BaseButton type="submit" variant="accent" class="min-h-12 px-5" :disabled="pending">{{ pending ? "Submitting..." : "Notify me" }}</BaseButton>
        </form>
    </div>
</template>
