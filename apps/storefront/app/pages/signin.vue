<script setup lang="ts">
import type { TurnstileChallengeInstance } from "~/types/forms"

import AuthPage from "~/components/Auth/AuthPage.vue"
import PasswordInput from "~/components/Forms/PasswordInput.vue"
import TurnstileChallenge from "~/components/Forms/TurnstileChallenge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseModal from "~/components/Shared/BaseModal.vue"
import { usePostHog } from "~/composables/analytics/usePostHog"
import { useCustomerAuth } from "~/composables/auth/useCustomerAuth"
import { useSnackbar } from "~/composables/shared/useSnackbar"
import { useTurnstileSubmit } from "~/composables/shared/useTurnstileSubmit"
import { focusFirstInvalidField } from "~/utils/focusFirstInvalidField"
import { API_ERROR_CODES } from "~~/shared/api-errors"
import { isValidEmail } from "~~/shared/validation"

useHead({
    title: "Sign in | Medusa Commerce",
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})
definePageMeta({ layout: "default" })

const router = useRouter()

const showResetDialog = ref<boolean>(false)
const loginErrors = ref<{ email: string; password: string }>({ email: "", password: "" })
const resetEmailError = ref<string>("")

const loginEmail = ref<string>("")
const loginPassword = ref<string>("")
const loginIsSubmitting = ref<boolean>(false)
const loginChallenge = useTemplateRef<TurnstileChallengeInstance>("loginChallenge")
const resetChallenge = useTemplateRef<TurnstileChallengeInstance>("resetChallenge")
const { pending: resetIsSubmitting, submit: submitReset } = useTurnstileSubmit(resetChallenge)

const resetEmail = ref<string>("")
const sharedLoginError = computed<boolean>(() => Boolean(loginErrors.value.email) && loginErrors.value.email === loginErrors.value.password)
const accountBenefits = ["Faster checkout with saved addresses", "Order history and tracking", "A wishlist you can come back to"]
const resetPasswordTitleId = useId()
const resetPasswordDescriptionId = useId()

const auth = useCustomerAuth()
const posthog = usePostHog()
const { showSnackbar } = useSnackbar()
const INVALID_CREDENTIALS_MESSAGE = "Email or password is incorrect. Please check your details and try again."

async function handleLogin(event: Event): Promise<void> {
    if (loginIsSubmitting.value) {
        return
    }

    const form = event.currentTarget

    loginErrors.value = { email: "", password: "" }

    if (!loginEmail.value) {
        loginErrors.value.email = "Email is required"
    } else if (!isValidEmail(loginEmail.value)) {
        loginErrors.value.email = "Enter a valid email address"
    }

    if (!loginPassword.value) {
        loginErrors.value.password = "Password is required"
    }

    if (loginErrors.value.email || loginErrors.value.password) {
        void focusFirstInvalidField(form)
        return
    }

    loginIsSubmitting.value = true

    try {
        const turnstileToken = await loginChallenge.value?.getToken()

        if (!turnstileToken) {
            return
        }

        const customer = await auth.login(loginEmail.value, loginPassword.value, { loadCart: true, turnstileToken })

        if (!customer) {
            loginChallenge.value?.reset()

            // Errors with an inline alert are announced there (and credential errors move focus to the email
            // field); only the rest go to the snackbar, so nothing is announced twice.
            if (auth.errorCode.value === API_ERROR_CODES.verificationFailed) {
                loginChallenge.value?.showError("Security verification failed. Please complete the challenge and try again.")
            } else if (auth.errorCode.value === API_ERROR_CODES.invalidCredentials) {
                loginErrors.value.email = INVALID_CREDENTIALS_MESSAGE
                loginErrors.value.password = INVALID_CREDENTIALS_MESSAGE
                void focusFirstInvalidField(form)
            } else {
                showSnackbar(auth.error.value ?? "Could not sign in. Please try again.", "error")
            }

            return
        }

        // Identified by customer id; the email stays out of analytics.
        posthog?.identify(customer.id)
        posthog?.capture("user_signed_in", { method: "email" })

        await router.push("/")
    } finally {
        loginIsSubmitting.value = false
    }
}

async function handleSocialLogin(provider: "google" | "facebook") {
    posthog?.capture("user_signed_in", { method: provider })
    await auth.startSocialLogin(provider, "/")
}

async function handleReset(event: Event): Promise<void> {
    if (!resetEmail.value) {
        resetEmailError.value = "Email is required"
    } else if (!isValidEmail(resetEmail.value)) {
        resetEmailError.value = "Enter a valid email address"
    } else {
        resetEmailError.value = ""
    }

    if (resetEmailError.value) {
        void focusFirstInvalidField(event.currentTarget)
        return
    }

    try {
        await submitReset(async (turnstileToken) => {
            await $fetch("/api/account/password-reset", { method: "POST", body: { email: resetEmail.value, turnstileToken } })

            // Same message whether or not the account exists, so the form cannot be used to probe for accounts.
            showSnackbar("If an account exists, password reset instructions will be sent.", "success")
            showResetDialog.value = false
            resetEmail.value = ""
        })
    } catch {
        showSnackbar("An unexpected error occurred. Please try again.", "error")
    }
}
</script>

<template>
    <div>
        <AuthPage title="Sign in" intro="Welcome back. Sign in to check out faster and see your orders.">
            <form class="grid gap-4" novalidate @submit.prevent="handleLogin">
                <p v-if="sharedLoginError" id="signin-credentials-error" class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
                    {{ loginErrors.email }}
                </p>

                <div>
                    <label for="signin-email" class="mb-1.5 block text-sm font-semibold text-slate-950">Email</label>
                    <input
                        id="signin-email"
                        v-model.trim="loginEmail"
                        name="email"
                        type="email"
                        inputmode="email"
                        autocomplete="email"
                        autocapitalize="off"
                        spellcheck="false"
                        class="ui-field"
                        :aria-invalid="Boolean(loginErrors.email) || undefined"
                        :aria-describedby="loginErrors.email ? (sharedLoginError ? 'signin-credentials-error' : 'signin-email-error') : undefined"
                        required
                    />
                    <p v-if="loginErrors.email && !sharedLoginError" id="signin-email-error" class="mt-1.5 text-sm text-rose-700">{{ loginErrors.email }}</p>
                </div>

                <div>
                    <div class="mb-1.5 flex items-center justify-between gap-3">
                        <label for="signin-password" class="text-sm font-semibold text-slate-950">Password</label>
                        <BaseButton
                            type="button"
                            class="rounded text-sm font-semibold text-amber-900 hover:underline focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden"
                            @click="showResetDialog = true"
                        >
                            Forgot password?
                        </BaseButton>
                    </div>
                    <PasswordInput
                        id="signin-password"
                        v-model="loginPassword"
                        name="password"
                        autocomplete="current-password"
                        :invalid="Boolean(loginErrors.password)"
                        :aria-describedby="loginErrors.password ? (sharedLoginError ? 'signin-credentials-error' : 'signin-password-error') : undefined"
                        required
                    />
                    <p v-if="loginErrors.password && !sharedLoginError" id="signin-password-error" class="mt-1.5 text-sm text-rose-700">
                        {{ loginErrors.password }}
                    </p>
                </div>

                <TurnstileChallenge ref="loginChallenge" action="login" />

                <BaseButton type="submit" class="ui-btn-primary min-h-12 w-full" :disabled="loginIsSubmitting">
                    {{ loginIsSubmitting ? "Signing in…" : "Sign in" }}
                </BaseButton>
            </form>

            <div class="relative my-6 text-center text-sm text-slate-500">
                <span class="absolute inset-x-0 top-1/2 border-t border-slate-200" aria-hidden="true"></span>
                <span class="relative bg-white px-3">or</span>
            </div>

            <div class="grid gap-3">
                <BaseButton type="button" class="ui-btn-secondary min-h-12 w-full gap-3" @click="handleSocialLogin('google')">
                    <img src="/images/google_login_icon.svg" width="20" height="20" alt="" />
                    Continue with Google
                </BaseButton>
                <BaseButton type="button" class="ui-btn-secondary min-h-12 w-full gap-3" @click="handleSocialLogin('facebook')">
                    <img src="/images/facebook_login_icon.svg" width="20" height="20" alt="" />
                    Continue with Facebook
                </BaseButton>
            </div>

            <template #aside>
                <h2 class="text-lg font-bold text-slate-950">New customer?</h2>
                <p class="mt-1 text-sm leading-6 text-slate-600">Create an account in a minute and get:</p>
                <ul class="mt-4 grid gap-2.5 text-sm text-slate-700">
                    <li v-for="benefit in accountBenefits" :key="benefit" class="flex gap-2.5">
                        <svg viewBox="0 0 20 20" fill="none" class="mt-0.5 h-4 w-4 shrink-0 text-amber-600" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                            <path d="m4.5 10.5 3.5 3.5 7.5-8" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                        {{ benefit }}
                    </li>
                </ul>
                <NuxtLink to="/register" class="ui-btn-secondary mt-5 min-h-12 w-full">Create an account</NuxtLink>
                <p class="mt-5 border-t border-slate-200 pt-4 text-sm text-slate-600">
                    Checking on an order?
                    <NuxtLink to="/order-status" class="font-semibold text-amber-900 hover:underline">Track it without signing in</NuxtLink>
                </p>
            </template>
        </AuthPage>

        <BaseModal
            v-model="showResetDialog"
            :title-id="resetPasswordTitleId"
            :description-id="resetPasswordDescriptionId"
            close-label="Close password reset dialog"
            size="sm"
            content-class="p-5 sm:p-7"
        >
            <h2 :id="resetPasswordTitleId" class="pr-10 text-xl font-bold tracking-tight text-slate-950">Reset your password</h2>
            <p :id="resetPasswordDescriptionId" class="mt-2 text-sm leading-6 text-slate-600">
                Enter the email address you use to sign in and we will send you a link to choose a new password.
            </p>

            <form class="mt-5 grid gap-4" novalidate @submit.prevent="handleReset">
                <div>
                    <label for="reset-email" class="mb-1.5 block text-sm font-semibold text-slate-950">Email</label>
                    <input
                        id="reset-email"
                        v-model.trim="resetEmail"
                        type="email"
                        inputmode="email"
                        autocomplete="email"
                        autocapitalize="off"
                        spellcheck="false"
                        data-autofocus
                        class="ui-field"
                        :aria-invalid="Boolean(resetEmailError) || undefined"
                        :aria-describedby="resetEmailError ? 'reset-email-error' : undefined"
                        required
                    />
                    <p v-if="resetEmailError" id="reset-email-error" class="mt-1.5 text-sm text-rose-700">{{ resetEmailError }}</p>
                </div>

                <TurnstileChallenge ref="resetChallenge" action="password_reset" />

                <BaseButton type="submit" class="ui-btn-primary min-h-12 w-full" :disabled="resetIsSubmitting">
                    {{ resetIsSubmitting ? "Sending…" : "Send reset link" }}
                </BaseButton>
            </form>
        </BaseModal>
    </div>
</template>
