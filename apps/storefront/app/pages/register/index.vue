<script setup lang="ts">
import type { TurnstileChallengeInstance } from "~/types/forms"

import AuthPage from "~/components/Auth/AuthPage.vue"
import BaseInput from "~/components/Forms/BaseInput.vue"
import PasswordInput from "~/components/Forms/PasswordInput.vue"
import TurnstileChallenge from "~/components/Forms/TurnstileChallenge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { usePostHog } from "~/composables/analytics/usePostHog"
import { useCustomerAuth } from "~/composables/auth/useCustomerAuth"
import { useSnackbar } from "~/composables/shared/useSnackbar"
import { focusFirstInvalidField } from "~/utils/focusFirstInvalidField"
import { API_ERROR_CODES } from "~~/shared/api-errors"
import { getPasswordError, isValidEmail, PASSWORD_REQUIREMENTS_HINT } from "~~/shared/validation"

useHead({
    title: "Create an account | Medusa Commerce",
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
    formErrors.value = {
        firstName: firstName.value ? "" : "First name is required",
        lastName: lastName.value ? "" : "Last name is required",
        email: !email.value ? "Email is required" : isValidEmail(email.value) ? "" : "Enter a valid email address",
        password: getPasswordError(password.value)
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
                formErrors.value.email = "An account with this email already exists."
                emailTaken.value = true
                void focusFirstInvalidField(form)
            } else {
                showSnackbar(auth.error.value ?? "We could not create your account. Check your details and try again.", "error")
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
    <AuthPage title="Create an account" intro="Save your details for faster checkout and keep track of your orders.">
        <form class="grid gap-4" novalidate @submit.prevent="handleRegister">
            <div class="grid gap-4 sm:grid-cols-2">
                <BaseInput
                    id="register-first-name"
                    v-model.trim="firstName"
                    label="First name"
                    name="firstName"
                    type="text"
                    autocomplete="given-name"
                    :error="formErrors.firstName"
                    required
                />
                <BaseInput
                    id="register-last-name"
                    v-model.trim="lastName"
                    label="Last name"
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
                label="Email"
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
                        <NuxtLinkLocale to="/signin" class="font-semibold underline">Sign in or reset your password</NuxtLinkLocale>.
                    </template>
                </template>
            </BaseInput>

            <PasswordInput
                id="register-password"
                v-model="password"
                label="Password"
                name="password"
                autocomplete="new-password"
                :hint="PASSWORD_REQUIREMENTS_HINT"
                :error="formErrors.password"
                required
            />

            <TurnstileChallenge ref="challenge" action="register" />

            <BaseButton type="submit" variant="primary" class="min-h-12 w-full" :disabled="isLoading">
                {{ isLoading ? "Creating account…" : "Create account" }}
            </BaseButton>

            <p class="text-xs leading-5 text-ink-subtle">
                Read how we use your details in our
                <NuxtLinkLocale to="/privacy" class="font-semibold text-ink-secondary underline">Privacy Policy</NuxtLinkLocale>.
            </p>
        </form>

        <template #footer>
            Already have an account?
            <NuxtLinkLocale to="/signin" class="font-semibold text-accent-900 hover:underline">Sign in</NuxtLinkLocale>
        </template>
    </AuthPage>
</template>
