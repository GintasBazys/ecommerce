<script setup lang="ts">
import type { TurnstileChallengeInstance, TurnstileWidgetInstance } from "~/types/forms"

import TurnstileWidget from "~/components/Forms/TurnstileWidget.vue"

// The Cloudflare Turnstile check every protected form runs before submitting (sign-in, register, checkout,
// restock requests). It renders nothing until the first submit, then shows the challenge if Cloudflare asks
// for one, and its own error message under it. Forms only call getToken(), and reset() after a failed request.
const { action } = defineProps<{
    action: string
}>()

const UNAVAILABLE_MESSAGE = "Security verification is currently unavailable. Please try again later."
const FAILED_MESSAGE = "Security verification failed. Please complete the challenge and try again."

const config = useRuntimeConfig()
const siteKey = computed<string>(() => String(config.public.TURNSTILE_SITE_KEY || ""))
const widget = useTemplateRef<TurnstileWidgetInstance>("widget")

const token = ref<string>("")
const resetKey = ref<number>(0)
const started = ref<boolean>(false)
const error = ref<string>("")

// A token for the next request: the current one if still unused, otherwise a fresh challenge.
// Returns null, with the reason shown, when verification is unavailable or fails.
async function getToken(): Promise<string | null> {
    error.value = ""

    if (!siteKey.value) {
        error.value = UNAVAILABLE_MESSAGE
        return null
    }

    if (token.value) {
        return token.value
    }

    started.value = true
    await nextTick()

    try {
        token.value = (await widget.value?.execute()) || ""
    } catch (cause: unknown) {
        error.value = cause instanceof Error ? cause.message : FAILED_MESSAGE
        return null
    }

    if (!token.value) {
        error.value = FAILED_MESSAGE
        return null
    }

    return token.value
}

// Tokens are single use, so any request that was sent with one needs a fresh challenge before a retry.
function reset(): void {
    token.value = ""
    resetKey.value += 1
}

// For a verification failure the server reported, shown where the challenge is.
function showError(message: string): void {
    error.value = message
}

function handleToken(value: string): void {
    token.value = value
    error.value = ""
}

function handleWidgetError(message: string): void {
    token.value = ""
    error.value = message
}

defineExpose<TurnstileChallengeInstance>({ getToken, reset, showError })
</script>

<template>
    <div v-if="started || error">
        <TurnstileWidget
            v-if="started && siteKey"
            ref="widget"
            :site-key="siteKey"
            :action="action"
            appearance="execute"
            execution="execute"
            :reset-key="resetKey"
            :model-value="token"
            @update:model-value="handleToken"
            @error="handleWidgetError"
            @expired="handleWidgetError"
        />
        <p v-if="error" class="mt-1.5 text-sm text-rose-700" role="alert">{{ error }}</p>
    </div>
</template>
