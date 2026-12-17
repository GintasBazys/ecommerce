<script setup lang="ts">
import type { TurnstileChallengeInstance } from "~/types/forms"

import AuthPage from "~/components/Auth/AuthPage.vue"
import BaseInput from "~/components/Forms/BaseInput.vue"
import PasswordInput from "~/components/Forms/PasswordInput.vue"
import TurnstileChallenge from "~/components/Forms/TurnstileChallenge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseModal from "~/components/Shared/BaseModal.vue"
import { usePostHog } from "~/composables/analytics/usePostHog"
import { useCustomerAuth } from "~/composables/auth/useCustomerAuth"
import { useMedusaLocale } from "~/composables/shared/useMedusaLocale"
import { useSnackbar } from "~/composables/shared/useSnackbar"
import { useTurnstileSubmit } from "~/composables/shared/useTurnstileSubmit"
import { focusFirstInvalidField } from "~/utils/focusFirstInvalidField"
import { API_ERROR_CODES } from "~~/shared/api-errors"
import { isValidEmail } from "~~/shared/validation"

const { t } = useI18n()

useHead({
    title: `${t("nav.signIn")} | Medusa Commerce`,
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})
definePageMeta({ layout: "default" })

const router = useRouter()
const localePath = useLocalePath()
const medusaLocale = useMedusaLocale()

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
const accountBenefits = [t("auth.signin.benefitCheckout"), t("auth.signin.benefitOrders"), t("auth.signin.benefitWishlist")]
const resetPasswordTitleId = useId()
const resetPasswordDescriptionId = useId()

const auth = useCustomerAuth()
const posthog = usePostHog()
const { showSnackbar } = useSnackbar()
const INVALID_CREDENTIALS_MESSAGE = t("api.signIn.invalidCredentials")

async function handleLogin(event: Event): Promise<void> {
    if (loginIsSubmitting.value) {
        return
    }

    const form = event.currentTarget

    loginErrors.value = { email: "", password: "" }

    if (!loginEmail.value) {
        loginErrors.value.email = t("validation.emailRequired")
    } else if (!isValidEmail(loginEmail.value)) {
        loginErrors.value.email = t("validation.emailInvalid")
    }

    if (!loginPassword.value) {
        loginErrors.value.password = t("api.password.required")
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
                loginChallenge.value?.showVerificationFailed()
            } else if (auth.errorCode.value === API_ERROR_CODES.invalidCredentials) {
                loginErrors.value.email = INVALID_CREDENTIALS_MESSAGE
                loginErrors.value.password = INVALID_CREDENTIALS_MESSAGE
                void focusFirstInvalidField(form)
            } else {
                showSnackbar(auth.error.value ?? t("auth.signInFailed"), "error")
            }

            return
        }

        // Identified by customer id; the email stays out of analytics.
        posthog?.identify(customer.id)
        posthog?.capture("user_signed_in", { method: "email" })

        await router.push(localePath("/"))
    } finally {
        loginIsSubmitting.value = false
    }
}

async function handleSocialLogin(provider: "google" | "facebook") {
    posthog?.capture("user_signed_in", { method: provider })
    await auth.startSocialLogin(provider, localePath("/"))
}

async function handleReset(event: Event): Promise<void> {
    if (!resetEmail.value) {
        resetEmailError.value = t("validation.emailRequired")
    } else if (!isValidEmail(resetEmail.value)) {
        resetEmailError.value = t("validation.emailInvalid")
    } else {
        resetEmailError.value = ""
    }

    if (resetEmailError.value) {
        void focusFirstInvalidField(event.currentTarget)
        return
    }

    try {
        await submitReset(async (turnstileToken) => {
            // The reset email is written in this page's language.
            await $fetch("/api/account/password-reset", {
                method: "POST",
                query: { locale: medusaLocale },
                body: { email: resetEmail.value, turnstileToken }
            })

            // Same message whether or not the account exists, so the form cannot be used to probe for accounts.
            showSnackbar(t("auth.signin.resetSent"), "success")
            showResetDialog.value = false
            resetEmail.value = ""
        })
    } catch {
        showSnackbar(t("auth.signin.resetFailed"), "error")
    }
}
</script>

<template>
    <div>
        <AuthPage :title="$t('nav.signIn')" :intro="$t('auth.signin.intro')">
            <form class="grid gap-4" novalidate @submit.prevent="handleLogin">
                <p v-if="sharedLoginError" id="signin-credentials-error" class="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700" role="alert">
                    {{ loginErrors.email }}
                </p>

                <!-- One credentials error is shown above both fields; each field then points at it instead of repeating it. -->
                <BaseInput
                    id="signin-email"
                    v-model.trim="loginEmail"
                    :label="$t('common.email')"
                    name="email"
                    type="email"
                    inputmode="email"
                    autocomplete="email"
                    autocapitalize="off"
                    spellcheck="false"
                    :error="sharedLoginError ? '' : loginErrors.email"
                    :invalid="Boolean(loginErrors.email)"
                    :aria-describedby="sharedLoginError && loginErrors.email ? 'signin-credentials-error' : undefined"
                    required
                />

                <PasswordInput
                    id="signin-password"
                    v-model="loginPassword"
                    :label="$t('common.password')"
                    name="password"
                    autocomplete="current-password"
                    :error="sharedLoginError ? '' : loginErrors.password"
                    :invalid="Boolean(loginErrors.password)"
                    :aria-describedby="sharedLoginError && loginErrors.password ? 'signin-credentials-error' : undefined"
                    required
                >
                    <template #label-action>
                        <BaseButton
                            class="text-accent-900 focus-visible:ring-focus rounded text-sm font-semibold hover:underline focus-visible:ring-2 focus-visible:outline-hidden"
                            @click="showResetDialog = true"
                        >
                            {{ $t("auth.signin.forgot") }}
                        </BaseButton>
                    </template>
                </PasswordInput>

                <TurnstileChallenge ref="loginChallenge" action="login" />

                <BaseButton type="submit" variant="primary" class="min-h-12 w-full" :disabled="loginIsSubmitting">
                    {{ loginIsSubmitting ? $t("auth.signingIn") : $t("nav.signIn") }}
                </BaseButton>
            </form>

            <div class="relative my-6 text-center text-sm text-ink-subtle">
                <span class="absolute inset-x-0 top-1/2 border-t border-slate-200" aria-hidden="true"></span>
                <span class="relative bg-white px-3">{{ $t("auth.or") }}</span>
            </div>

            <div class="grid gap-3">
                <BaseButton type="button" variant="secondary" class="min-h-12 w-full gap-3" @click="handleSocialLogin('google')">
                    <img src="/images/google_login_icon.svg" width="20" height="20" alt="" />
                    {{ $t("auth.continueWith", { provider: "Google" }) }}
                </BaseButton>
                <BaseButton type="button" variant="secondary" class="min-h-12 w-full gap-3" @click="handleSocialLogin('facebook')">
                    <img src="/images/facebook_login_icon.svg" width="20" height="20" alt="" />
                    {{ $t("auth.continueWith", { provider: "Facebook" }) }}
                </BaseButton>
            </div>

            <template #aside>
                <h2 class="text-lg font-bold text-ink-primary">{{ $t("auth.signin.newCustomer") }}</h2>
                <p class="mt-1 text-sm leading-6 text-ink-muted">{{ $t("auth.signin.newCustomerText") }}</p>
                <ul class="mt-4 grid gap-2.5 text-sm text-ink-secondary">
                    <li v-for="benefit in accountBenefits" :key="benefit" class="flex gap-2.5">
                        <svg viewBox="0 0 20 20" fill="none" class="mt-0.5 h-4 w-4 shrink-0 text-accent-600" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                            <path d="m4.5 10.5 3.5 3.5 7.5-8" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                        {{ benefit }}
                    </li>
                </ul>
                <NuxtLinkLocale to="/register" class="ui-btn-secondary mt-5 min-h-12 w-full">{{ $t("nav.createAccount") }}</NuxtLinkLocale>
                <p class="mt-5 border-t border-slate-200 pt-4 text-sm text-ink-muted">
                    {{ $t("auth.signin.checkingOrder") }}
                    <NuxtLinkLocale to="/order-status" class="font-semibold text-accent-900 hover:underline">{{ $t("auth.signin.trackWithout") }}</NuxtLinkLocale>
                </p>
            </template>
        </AuthPage>

        <BaseModal
            v-model="showResetDialog"
            :title-id="resetPasswordTitleId"
            :description-id="resetPasswordDescriptionId"
            :close-label="$t('auth.signin.closeReset')"
            size="sm"
            content-class="p-5 sm:p-7"
        >
            <h2 :id="resetPasswordTitleId" class="pr-10 text-xl font-bold tracking-tight text-ink-primary">{{ $t("auth.signin.resetTitle") }}</h2>
            <p :id="resetPasswordDescriptionId" class="mt-2 text-sm leading-6 text-ink-muted">
                {{ $t("auth.signin.resetText") }}
            </p>

            <form class="mt-5 grid gap-4" novalidate @submit.prevent="handleReset">
                <BaseInput
                    id="reset-email"
                    v-model.trim="resetEmail"
                    :label="$t('common.email')"
                    type="email"
                    inputmode="email"
                    autocomplete="email"
                    autocapitalize="off"
                    spellcheck="false"
                    data-autofocus
                    :error="resetEmailError"
                    required
                />

                <TurnstileChallenge ref="resetChallenge" action="password_reset" />

                <BaseButton type="submit" variant="primary" class="min-h-12 w-full" :disabled="resetIsSubmitting">
                    {{ resetIsSubmitting ? $t("auth.signin.sending") : $t("auth.signin.sendReset") }}
                </BaseButton>
            </form>
        </BaseModal>
    </div>
</template>
