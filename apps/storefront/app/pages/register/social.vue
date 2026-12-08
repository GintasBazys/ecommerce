<script setup lang="ts">
import { jwtDecode } from "jwt-decode"

import type { CustomJwtPayload } from "@/types/interfaces"
import type { CustomerDTO } from "@medusajs/types"
import type { IdentityResponse, SocialProvider, SocialStage } from "~/types/auth"

import AuthPage from "~/components/Auth/AuthPage.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { SOCIAL_AUTH_REDIRECT_KEY, SOCIAL_AUTH_PROVIDER_KEY, useCustomerAuth } from "~/composables/auth/useCustomerAuth"
import { useSnackbar } from "~/composables/shared/useSnackbar"

const config = useRuntimeConfig()
const router = useRouter()
const route = useRoute()
const customerStore = useCustomerStore()
const cartStore = useCartStore()

const medusaBaseUrl = String(config.public.MEDUSA_URL || "").replace(/\/+$/, "")
const loadingMessage = ref<string>("Starting sign-in…")
const errorMessage = ref<string>("")
const stage = ref<SocialStage>("authenticating")
const isRetrying = ref<boolean>(false)
const { showSnackbar } = useSnackbar()

function getStoredProvider(): SocialProvider | null {
    if (import.meta.server) {
        return null
    }

    const value = sessionStorage.getItem(SOCIAL_AUTH_PROVIDER_KEY)?.toLowerCase()

    if (value === "google" || value === "facebook") {
        return value
    }

    return null
}

const provider = computed<SocialProvider | null>(() => {
    const queryValue = String(route.query.provider || "").toLowerCase()

    if (queryValue === "google" || queryValue === "facebook") {
        return queryValue
    }

    return getStoredProvider()
})

const providerLabel = computed<string>(() => {
    if (provider.value === "facebook") {
        return "Facebook"
    }

    return "Google"
})

const isLoading = computed<boolean>(() => stage.value === "authenticating")
const statusTitle = computed<string>(() => {
    if (isLoading.value) {
        return `Signing you in with ${providerLabel.value}`
    }

    if (stage.value === "error") {
        return "We could not sign you in"
    }

    return "You are signed in"
})
const statusText = computed<string>(() => {
    if (isLoading.value) {
        return "This only takes a moment. Please keep this page open."
    }

    if (stage.value === "error") {
        return errorMessage.value
    }

    return "Taking you back to the store…"
})

// Calls to Medusa from this page authenticate with the bearer token only and send no cookies
// (`credentials: "omit"`): Medusa prefers a session cookie over the token, so a browser that is also
// signed in to the admin would otherwise get an admin token back from the refresh.
function getMedusaUrl(path: string): string {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`
    return `${medusaBaseUrl}${normalizedPath}`
}

function showNotification(message: string, color: "success" | "error"): void {
    showSnackbar(message, color)
}

function toText(value: unknown): string | null {
    return typeof value === "string" && value.trim().length > 0 ? value.trim() : null
}

function readPayloadMessage(payload: unknown): string | null {
    if (!payload || typeof payload !== "object") {
        return null
    }

    const data = payload as Record<string, unknown>
    return toText(data.message) || toText(data.statusMessage) || toText(data.error) || toText(data.error_description)
}

async function parseResponsePayload(response: Response): Promise<unknown> {
    try {
        return await response.json()
    } catch {
        return null
    }
}

function failAuth(message: string): void {
    stage.value = "error"
    loadingMessage.value = "Authentication failed"
    errorMessage.value = message
    showNotification(message, "error")
}

function getStoredRedirectPath(): string {
    if (import.meta.server) {
        return "/"
    }

    const value = sessionStorage.getItem(SOCIAL_AUTH_REDIRECT_KEY)
    if (typeof value === "string" && value.startsWith("/")) {
        return value
    }

    return "/"
}

function consumeStoredRedirectPath(): string {
    if (import.meta.server) {
        return "/"
    }

    const value = getStoredRedirectPath()
    sessionStorage.removeItem(SOCIAL_AUTH_REDIRECT_KEY)
    return value
}

async function sendCallback(activeProvider: SocialProvider): Promise<string> {
    const searchParams = new URLSearchParams(window.location.search)
    const callbackUrl = `${getMedusaUrl(`/auth/customer/${activeProvider}/callback`)}?${searchParams.toString()}`

    const response = await fetch(callbackUrl, {
        credentials: "omit",
        method: "POST"
    })
    const payload = await parseResponsePayload(response)

    if (!response.ok) {
        throw new Error(readPayloadMessage(payload) || "Could not validate social authentication callback.")
    }

    const token = toText((payload as { token?: unknown })?.token)
    if (!token) {
        throw new Error("Authentication token was not returned by the callback endpoint.")
    }

    return token
}

function splitName(name: string): { firstName: string; lastName: string } {
    const parts = name.trim().split(/\s+/)
    return {
        firstName: parts.shift() || "",
        lastName: parts.join(" ")
    }
}

function mapIdentityToCustomerFields(metadata: Record<string, unknown>): {
    email: string
    firstName: string
    lastName: string
} {
    const email = toText(metadata.email) || ""
    const givenName = toText(metadata.given_name) || toText(metadata.first_name) || ""
    const familyName = toText(metadata.family_name) || toText(metadata.last_name) || ""

    if (givenName || familyName) {
        return { email, firstName: givenName, lastName: familyName }
    }

    const fullName = toText(metadata.name)
    if (!fullName) {
        return { email, firstName: "", lastName: "" }
    }

    const parsed = splitName(fullName)
    return {
        email,
        firstName: parsed.firstName,
        lastName: parsed.lastName
    }
}

async function createCustomer(token: string, metadata: Record<string, unknown>): Promise<void> {
    const customerFields = mapIdentityToCustomerFields(metadata)
    const response = await fetch(getMedusaUrl("/store/customers"), {
        credentials: "omit",
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            "x-publishable-api-key": config.public.PUBLISHABLE_KEY
        },
        body: JSON.stringify({
            email: customerFields.email,
            first_name: customerFields.firstName,
            last_name: customerFields.lastName
        })
    })

    if (!response.ok) {
        const payload = await parseResponsePayload(response)
        throw new Error(readPayloadMessage(payload) || "Could not create customer profile.")
    }
}

async function refreshToken(token: string): Promise<string> {
    const response = await fetch(getMedusaUrl("/auth/token/refresh"), {
        credentials: "omit",
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`
        }
    })
    const payload = await parseResponsePayload(response)

    if (!response.ok) {
        throw new Error(readPayloadMessage(payload) || "Could not refresh authentication token.")
    }

    const refreshedToken = toText((payload as { token?: unknown })?.token)
    if (!refreshedToken) {
        throw new Error("Token refresh succeeded but no token was returned.")
    }

    return refreshedToken
}

// Medusa reads the identity from the bearer token, so only the token is sent.
async function fetchIdentity(token: string): Promise<Record<string, unknown>> {
    const response = await fetch(getMedusaUrl("/store/identity"), {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
            "x-publishable-api-key": config.public.PUBLISHABLE_KEY
        }
    })
    const payload = await parseResponsePayload(response)

    if (!response.ok) {
        throw new Error(readPayloadMessage(payload) || "Could not retrieve identity details.")
    }

    const identityPayload = payload as IdentityResponse
    return identityPayload.authIdentity?.user_metadata || {}
}

async function validateAndAuthenticate(): Promise<void> {
    if (!provider.value) {
        failAuth("The callback provider is missing or invalid. Please start sign-in again.")
        return
    }

    const oauthError = toText(route.query.error)
    if (oauthError) {
        const description = toText(route.query.error_description)
        failAuth(description || `Social sign-in returned an error: ${oauthError}.`)
        return
    }

    if (!toText(route.query.state)) {
        failAuth("The callback is missing required state information. Please try signing in again.")
        return
    }

    try {
        loadingMessage.value = "Connecting…"
        let token = await sendCallback(provider.value)

        loadingMessage.value = "Checking your account…"
        const decodedToken = jwtDecode<CustomJwtPayload>(token)
        const shouldCreateCustomer = !decodedToken.actor_id
        if (!toText(decodedToken.auth_identity_id)) {
            throw new Error("The authentication token is missing identity details.")
        }

        if (shouldCreateCustomer) {
            loadingMessage.value = "Creating your account…"
            const metadata = await fetchIdentity(token)
            await createCustomer(token, metadata)
            token = await refreshToken(token)
        }

        loadingMessage.value = "Signing you in…"
        const sessionPayload = await $fetch<{ success: boolean; customer: CustomerDTO | null }>("/api/social/session", {
            method: "POST",
            credentials: "include",
            body: { token }
        })

        const customer = sessionPayload.customer
        if (!customer) {
            throw new Error("Authentication finished, but customer details were not returned.")
        }

        customerStore.setCustomer(customer)

        try {
            await assignCustomerToCart(cartStore)
        } catch (error: unknown) {
            console.error("Could not assign customer to cart", error)
        }

        stage.value = "success"
        loadingMessage.value = "Signed in. Redirecting…"
        showNotification(`Welcome, ${customer.email}!`, "success")

        const destination = consumeStoredRedirectPath()
        await router.replace(destination)
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Authentication failed due to an unknown error."
        failAuth(message)
    }
}

async function retrySocialLogin(): Promise<void> {
    if (!provider.value) {
        failAuth("Cannot retry because the provider is missing.")
        return
    }

    isRetrying.value = true

    try {
        const auth = useCustomerAuth()
        await auth.startSocialLogin(provider.value, getStoredRedirectPath())
    } finally {
        isRetrying.value = false
    }
}

useHead({
    title: "Signing in | Medusa Commerce",
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})

onMounted(() => {
    void validateAndAuthenticate()
})
</script>

<template>
    <AuthPage :title="statusTitle" :intro="statusText">
        <div v-if="isLoading" aria-live="polite">
            <div class="h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Signing in" :aria-valuetext="loadingMessage">
                <div class="h-full w-3/5 animate-pulse rounded-full bg-amber-500"></div>
            </div>
            <p class="mt-3 text-sm text-slate-600">{{ loadingMessage }}</p>
        </div>

        <div v-else-if="stage === 'error'" class="grid gap-3">
            <BaseButton type="button" class="ui-btn-primary min-h-12 w-full" :disabled="isRetrying" @click="retrySocialLogin">
                {{ isRetrying ? "Retrying…" : `Try ${providerLabel} again` }}
            </BaseButton>
            <NuxtLink to="/signin" class="ui-btn-secondary min-h-12 w-full">Back to sign in</NuxtLink>
        </div>
    </AuthPage>
</template>
