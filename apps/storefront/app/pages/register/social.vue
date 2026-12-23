<script setup lang="ts">
import { jwtDecode } from "jwt-decode"

import type { CustomJwtPayload } from "@/types/interfaces"
import type { CustomerDTO } from "@medusajs/types"
import type { IdentityResponse, SocialProvider, SocialStage } from "~/types/auth"

import AuthPage from "~/components/Auth/AuthPage.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { SOCIAL_AUTH_REDIRECT_KEY, SOCIAL_AUTH_PROVIDER_KEY, useCustomerAuth } from "~/composables/auth/useCustomerAuth"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { useSnackbar } from "~/composables/shared/useSnackbar"

const { $api } = useNuxtApp()

const config = useRuntimeConfig()
const locale = pageLanguage()
const router = useRouter()
const route = useRoute()
const customerStore = useCustomerStore()
const cartStore = useCartStore()

const medusaBaseUrl = config.public.medusaUrl.replace(/\/+$/, "")
const { t } = useI18n()
const { apiErrorMessage } = useApiErrorMessage()
const loadingMessage = ref<string>(t("auth.social.starting"))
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
        return t("auth.social.signingInWith", { provider: providerLabel.value })
    }

    if (stage.value === "error") {
        return t("auth.social.failedTitle")
    }

    return t("auth.social.signedInTitle")
})
const statusText = computed<string>(() => {
    if (isLoading.value) {
        return t("auth.social.keepOpen")
    }

    if (stage.value === "error") {
        return errorMessage.value
    }

    return t("auth.social.takingBack")
})

// Calls to Medusa from this page authenticate with the bearer token only and send no cookies
// (`credentials: "omit"`): Medusa prefers a session cookie over the token, so a browser that is also
// signed in to the admin would otherwise get an admin token back from the refresh.
function getMedusaUrl(path: string): string {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`
    return `${medusaBaseUrl}${normalizedPath}`
}

function toText(value: unknown): string | null {
    return typeof value === "string" && value.trim().length > 0 ? value.trim() : null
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
    loadingMessage.value = t("auth.social.authFailed")
    errorMessage.value = message
    showSnackbar(message, "error")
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
        throw new Error(`Social sign-in callback failed with ${response.status}`, { cause: payload })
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
            "x-publishable-api-key": config.public.publishableKey
        },
        // The locale is kept on the customer, so Medusa emails them in the language they signed up in.
        body: JSON.stringify({
            email: customerFields.email,
            first_name: customerFields.firstName,
            last_name: customerFields.lastName,
            metadata: { locale }
        })
    })

    if (!response.ok) {
        const payload = await parseResponsePayload(response)
        throw new Error(`Creating the customer failed with ${response.status}`, { cause: payload })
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
        throw new Error(`Refreshing the token failed with ${response.status}`, { cause: payload })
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
            "x-publishable-api-key": config.public.publishableKey
        }
    })
    const payload = await parseResponsePayload(response)

    if (!response.ok) {
        throw new Error(`Loading the identity failed with ${response.status}`, { cause: payload })
    }

    const identityPayload = payload as IdentityResponse
    return identityPayload.authIdentity?.user_metadata || {}
}

async function validateAndAuthenticate(): Promise<void> {
    if (!provider.value) {
        failAuth(t("auth.social.providerMissing"))
        return
    }

    // The provider's error text comes from the link, so it is logged rather than shown.
    const oauthError = toText(route.query.error)
    if (oauthError) {
        console.error("Social sign-in returned an error", { error: oauthError, description: toText(route.query.error_description) })
        failAuth(t("auth.social.cancelled", { provider: providerLabel.value }))
        return
    }

    const state = toText(route.query.state)
    if (!state) {
        failAuth(t("auth.social.stateMissing"))
        return
    }

    try {
        loadingMessage.value = t("auth.social.connecting")
        let token = await sendCallback(provider.value)

        loadingMessage.value = t("auth.social.checking")
        const decodedToken = jwtDecode<CustomJwtPayload>(token)
        const shouldCreateCustomer = !decodedToken.actor_id
        if (!toText(decodedToken.auth_identity_id)) {
            throw new Error("The authentication token is missing identity details.")
        }

        if (shouldCreateCustomer) {
            loadingMessage.value = t("auth.social.creating")
            const metadata = await fetchIdentity(token)
            await createCustomer(token, metadata)
            token = await refreshToken(token)
        }

        loadingMessage.value = t("auth.social.signingIn")
        const sessionPayload = await $api<{ success: boolean; customer: CustomerDTO | null }>("/api/social/session", {
            method: "POST",
            credentials: "include",
            // The server only accepts the state of a sign-in this browser started.
            body: { token, state }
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
        loadingMessage.value = t("auth.social.redirecting")
        showSnackbar(t("auth.welcome", { email: customer.email }), "success")

        const destination = consumeStoredRedirectPath()
        await router.replace(destination)
    } catch (error: unknown) {
        console.error("Social sign-in failed", error)
        failAuth(apiErrorMessage(error, t("auth.social.failed", { provider: providerLabel.value })))
    }
}

async function retrySocialLogin(): Promise<void> {
    if (!provider.value) {
        failAuth(t("auth.social.retryMissing"))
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
    title: t("auth.social.metaTitle"),
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})

onMounted(() => {
    void validateAndAuthenticate()
})
</script>

<template>
    <AuthPage :title="statusTitle" :intro="statusText">
        <div v-if="isLoading" aria-live="polite">
            <div class="h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" :aria-label="$t('auth.social.metaTitle')" :aria-valuetext="loadingMessage">
                <div class="h-full w-3/5 animate-pulse rounded-full bg-accent-500"></div>
            </div>
            <p class="mt-3 text-sm text-ink-muted">{{ loadingMessage }}</p>
        </div>

        <div v-else-if="stage === 'error'" class="grid gap-3">
            <BaseButton type="button" variant="primary" class="min-h-12 w-full" :disabled="isRetrying" @click="retrySocialLogin">
                {{ isRetrying ? $t("auth.social.retrying") : $t("auth.social.retry", { provider: providerLabel }) }}
            </BaseButton>
            <NuxtLinkLocale to="/signin" class="ui-btn-secondary min-h-12 w-full">{{ $t("auth.backToSignIn") }}</NuxtLinkLocale>
        </div>
    </AuthPage>
</template>
