<script setup lang="ts">
import type { TurnstileChallengeInstance } from "~/types/forms"

import AuthPage from "~/components/Auth/AuthPage.vue"
import BaseInput from "~/components/Forms/BaseInput.vue"
import PasswordInput from "~/components/Forms/PasswordInput.vue"
import TurnstileChallenge from "~/components/Forms/TurnstileChallenge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { usePostHog } from "~/composables/analytics/usePostHog"
import { useCustomerAuth } from "~/composables/auth/useCustomerAuth"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { useSnackbar } from "~/composables/shared/useSnackbar"
import { focusFirstInvalidField } from "~/utils/focusFirstInvalidField"
import { API_ERROR_CODES } from "~~/shared/api-errors"
import { getPasswordError, isValidEmail, MIN_PASSWORD_LENGTH, PASSWORD_REQUIREMENTS_HINT } from "~~/shared/validation"

const { t } = useI18n()
const { translateApiMessage } = useApiErrorMessage()

useHead({
    title: `${t("nav.createAccount")} | Medusa Commerce`,
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})

definePageMeta({
    layout: "default"
})

const router = useRouter()
const localePath = useLocalePath()
const posthog = usePostHog()
const auth = useCustomerAuth()
const { showSnackbar } = useSnackbar()
const challenge = useTemplateRef<TurnstileChallengeInstance>("challenge")

const isLoading = ref<boolean>(false)
const firstName = ref<string>("")
const lastName = ref<string>("")
const email = ref<string>("")
const password = ref<string>("")
// Set when the API reports the email is registered, to offer sign-in and password reset links.
const emailTaken = ref<boolean>(false)
const formErrors = ref<{ firstName: string; lastName: string; email: string; password: string }>({
    firstName: "",
    lastName: "",
    email: "",
    password: ""
})

function validateForm(): boolean {
    emailTaken.value = false
    const passwordError = getPasswordError(password.value)
    formErrors.value = {
        firstName: firstName.value ? "" : t("validation.firstNameRequired"),
        lastName: lastName.value ? "" : t("validation.lastNameRequired"),
        email: !email.value ? t("validation.emailRequired") : isValidEmail(email.value) ? "" : t("validation.emailInvalid"),
        password: passwordError ? translateApiMessage({ key: passwordError }) : ""
    }

    return Object.values(formErrors.value).every((message) => !message)
}

async function handleRegister(event: Event): Promise<void> {
    if (isLoading.value) {
        return
    }

    // Read before any await: currentTarget is cleared once the event has been dispatched.
    const form = event.currentTarget

    if (!validateForm()) {
        void focusFirstInvalidField(form)
        return
    }

    isLoading.value = true

    try {
        const turnstileToken = await challenge.value?.getToken()

        if (!turnstileToken) {
            return
        }

        const customer = await auth.register({
            email: email.value,
            password: password.value,
            first_name: firstName.value,
            last_name: lastName.value,
            turnstileToken
        })

        if (!customer) {
            challenge.value?.reset()

            if (auth.errorCode.value === API_ERROR_CODES.verificationFailed) {
                challenge.value?.showVerificationFailed()
            } else if (auth.errorCode.value === API_ERROR_CODES.emailTaken) {
                formErrors.value.email = t("auth.register.emailTaken")
                emailTaken.value = true
                void focusFirstInvalidField(form)
            } else {
                showSnackbar(auth.error.value ?? t("auth.register.failed"), "error")
            }

            return
        }

        // Identified by customer id; the email stays out of analytics.
        posthog?.identify(customer.id)
        posthog?.capture("user_registered")
        await router.push(localePath("/"))
    } finally {
        isLoading.value = false
    }
}
</script>

<template>
    <AuthPage :title="$t('nav.createAccount')" :intro="$t('auth.register.intro')">
        <form class="grid gap-4" novalidate @submit.prevent="handleRegister">
            <div class="grid gap-4 sm:grid-cols-2">
                <BaseInput
                    id="register-first-name"
                    v-model.trim="firstName"
                    :label="$t('common.firstName')"
                    name="firstName"
                    type="text"
                    autocomplete="given-name"
                    :error="formErrors.firstName"
                    required
                />
                <BaseInput
                    id="register-last-name"
                    v-model.trim="lastName"
                    :label="$t('common.lastName')"
                    name="lastName"
                    type="text"
                    autocomplete="family-name"
                    :error="formErrors.lastName"
                    required
                />
            </div>

            <BaseInput
                id="register-email"
                v-model.trim="email"
                :label="$t('common.email')"
                name="email"
                type="email"
                inputmode="email"
                autocomplete="email"
                autocapitalize="off"
                spellcheck="false"
                :error="formErrors.email"
                required
            >
                <template #error>
                    {{ formErrors.email }}
                    <template v-if="emailTaken">
                        <NuxtLinkLocale to="/signin" class="font-semibold underline">{{ $t("auth.register.signInOrReset") }}</NuxtLinkLocale>.
                    </template>
                </template>
            </BaseInput>

            <PasswordInput
                id="register-password"
                v-model="password"
                :label="$t('common.password')"
                name="password"
                autocomplete="new-password"
                :hint="$t(PASSWORD_REQUIREMENTS_HINT, { min: MIN_PASSWORD_LENGTH })"
                :error="formErrors.password"
                required
            />

            <TurnstileChallenge ref="challenge" action="register" />

            <BaseButton type="submit" variant="primary" class="min-h-12 w-full" :disabled="isLoading">
                {{ isLoading ? $t("auth.creatingAccount") : $t("auth.register.submit") }}
            </BaseButton>

            <p class="text-xs leading-5 text-ink-subtle">
                <i18n-t keypath="auth.register.privacy" scope="global">
                    <template #policy>
                        <NuxtLinkLocale to="/privacy" class="font-semibold text-ink-secondary underline">{{ $t("auth.register.privacyPolicy") }}</NuxtLinkLocale>
                    </template>
                </i18n-t>
            </p>
        </form>

        <template #footer>
            {{ $t("auth.register.haveAccount") }}
            <NuxtLinkLocale to="/signin" class="font-semibold text-accent-900 hover:underline">{{ $t("nav.signIn") }}</NuxtLinkLocale>
        </template>
    </AuthPage>
</template>
