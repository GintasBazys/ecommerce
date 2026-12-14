<script setup lang="ts">
import { until, useIntersectionObserver } from "@vueuse/core"

import type { TurnstileChallengeInstance } from "~/types/forms"

// The visible Cloudflare Turnstile check every anonymous form runs before submitting (sign-in, register,
// password reset, checkout account, newsletter, restock requests, order access). The managed widget renders
// as the form nears the viewport, so it usually passes on its own while the visitor types, and shows a
// checkbox when Cloudflare asks for one. Forms call getToken() before a request and reset() after it,
// because tokens are single use.
const { action } = defineProps<{
    action: string
}>()

const SCRIPT_ID = "turnstile-api-script"
const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
const UNAVAILABLE_MESSAGE = "Security verification is currently unavailable. Please try again later."
const LOAD_FAILED_MESSAGE = "Security verification failed to load. Please refresh the page and try again."
const FAILED_MESSAGE = "Security verification failed. Please complete the challenge and try again."
const DOMAIN_NOT_ALLOWED_MESSAGE = "Security verification is not configured for this domain. Please try again later."
const UNSUPPORTED_MESSAGE = "Your browser does not support security verification. Please try another browser."

const config = useRuntimeConfig()
const siteKey = String(config.public.TURNSTILE_SITE_KEY || "")
const container = useTemplateRef<HTMLElement>("container")

const token = ref<string>("")
const error = ref<string>("")
let widgetId: string | null = null
let rendering: Promise<void> | null = null

function loadScript(): Promise<void> {
    if (window.turnstile) {
        return Promise.resolve()
    }

    let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null

    if (!script) {
        script = document.createElement("script")
        script.id = SCRIPT_ID
        script.src = SCRIPT_URL
        script.async = true
        document.head.appendChild(script)
    }

    const loading = script

    return new Promise((resolve, reject) => {
        loading.addEventListener("load", () => resolve(), { once: true })
        loading.addEventListener("error", () => reject(new Error(LOAD_FAILED_MESSAGE)), { once: true })
    })
}

function fail(message: string): void {
    token.value = ""
    error.value = message
}

async function renderWidget(): Promise<void> {
    await loadScript()

    if (!container.value || !window.turnstile) {
        throw new Error(LOAD_FAILED_MESSAGE)
    }

    widgetId = window.turnstile.render(container.value, {
        sitekey: siteKey,
        action,
        theme: "light",
        size: "flexible",
        appearance: "always",
        execution: "render",
        "refresh-expired": "auto",
        // The token goes in each request's JSON body, so the widget adds no hidden input to the form.
        "response-field": false,
        callback: (value) => {
            token.value = value
            error.value = ""
        },
        "error-callback": (errorCode) => {
            fail(errorCode === "110200" ? DOMAIN_NOT_ALLOWED_MESSAGE : FAILED_MESSAGE)
            // Tells Turnstile the error was handled, so it does not log it again.
            return true
        },
        "expired-callback": () => {
            token.value = ""
        },
        "timeout-callback": () => fail(FAILED_MESSAGE),
        "unsupported-callback": () => fail(UNSUPPORTED_MESSAGE)
    })
}

// Renders once, however many callers ask. A failed attempt shows why, and the next caller tries again.
function ensureRendered(): Promise<void> {
    rendering ??= renderWidget().catch(() => {
        rendering = null
        fail(LOAD_FAILED_MESSAGE)
    })

    return rendering
}

// The token for the next request, waiting for the widget if its check is still running.
// Returns null, with the reason shown, when verification is unavailable or fails.
async function getToken(): Promise<string | null> {
    if (!siteKey) {
        error.value = UNAVAILABLE_MESSAGE
        return null
    }

    // After a failure the widget may never call back on its own, so the retry starts a fresh check.
    if (error.value) {
        reset()
    }

    error.value = ""
    await ensureRendered()
    await until(() => token.value || error.value).toBeTruthy()

    return token.value || null
}

// Tokens are single use, so any request that was sent with one needs a fresh check before a retry.
function reset(): void {
    token.value = ""

    if (widgetId) {
        window.turnstile?.reset(widgetId)
    }
}

// For a token the server rejected.
function showVerificationFailed(): void {
    error.value = FAILED_MESSAGE
}

const { stop: stopObserving } = useIntersectionObserver(
    container,
    ([entry]) => {
        if (entry?.isIntersecting) {
            stopObserving()
            void ensureRendered()
        }
    },
    { rootMargin: "200px" }
)

onBeforeUnmount(() => {
    if (widgetId) {
        window.turnstile?.remove(widgetId)
    }
})

defineExpose<TurnstileChallengeInstance>({ getToken, reset, showVerificationFailed })
</script>

<template>
    <div v-if="siteKey || error">
        <!-- Reserves the widget's 65px height so the form does not jump when Cloudflare's iframe appears. -->
        <div v-if="siteKey" ref="container" class="min-h-[65px] w-full"></div>
        <p v-if="error" class="mt-1.5 text-sm text-danger-700" role="alert">{{ error }}</p>
    </div>
</template>
