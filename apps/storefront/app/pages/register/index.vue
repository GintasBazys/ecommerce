<script setup lang="ts">
import type { TurnstileChallengeInstance } from "~/types/forms"

import AuthPage from "~/components/Auth/AuthPage.vue"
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
                challenge.value?.showError("Security verification failed. Please complete the challenge and try again.")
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
        await router.push("/")
    } finally {
        isLoading.value = false
    }
}
</script>

<template>
    <AuthPage title="Create an account" intro="Save your details for faster checkout and keep track of your orders.">
        <form class="grid gap-4" novalidate @submit.prevent="handleRegister">
            <div class="grid gap-4 sm:grid-cols-2">
                <div>
                    <label for="register-first-name" class="mb-1.5 block text-sm font-semibold text-slate-950">First name</label>
                    <input
                        id="register-first-name"
                        v-model.trim="firstName"
                        name="firstName"
                        type="text"
                        autocomplete="given-name"
                        class="ui-field"
                        :aria-invalid="Boolean(formErrors.firstName) || undefined"
                        :aria-describedby="formErrors.firstName ? 'register-first-name-error' : undefined"
                        required
                    />
                    <p v-if="formErrors.firstName" id="register-first-name-error" class="mt-1.5 text-sm text-rose-700">{{ formErrors.firstName }}</p>
                </div>
                <div>
                    <label for="register-last-name" class="mb-1.5 block text-sm font-semibold text-slate-950">Last name</label>
                    <input
                        id="register-last-name"
                        v-model.trim="lastName"
                        name="lastName"
                        type="text"
                        autocomplete="family-name"
                        class="ui-field"
                        :aria-invalid="Boolean(formErrors.lastName) || undefined"
                        :aria-describedby="formErrors.lastName ? 'register-last-name-error' : undefined"
                        required
                    />
                    <p v-if="formErrors.lastName" id="register-last-name-error" class="mt-1.5 text-sm text-rose-700">{{ formErrors.lastName }}</p>
                </div>
            </div>

            <div>
                <label for="register-email" class="mb-1.5 block text-sm font-semibold text-slate-950">Email</label>
                <input
                    id="register-email"
                    v-model.trim="email"
                    name="email"
                    type="email"
                    inputmode="email"
                    autocomplete="email"
                    autocapitalize="off"
                    spellcheck="false"
                    class="ui-field"
                    :aria-invalid="Boolean(formErrors.email) || undefined"
                    :aria-describedby="formErrors.email ? 'register-email-error' : undefined"
                    required
                />
                <p v-if="formErrors.email" id="register-email-error" class="mt-1.5 text-sm text-rose-700">
                    {{ formErrors.email }}
                    <template v-if="emailTaken">
                        <NuxtLink to="/signin" class="font-semibold underline">Sign in or reset your password</NuxtLink>.
                    </template>
                </p>
            </div>

            <div>
                <label for="register-password" class="mb-1.5 block text-sm font-semibold text-slate-950">Password</label>
                <PasswordInput
                    id="register-password"
                    v-model="password"
                    name="password"
                    autocomplete="new-password"
                    :invalid="Boolean(formErrors.password)"
                    :aria-describedby="formErrors.password ? 'register-password-hint register-password-error' : 'register-password-hint'"
                    required
                />
                <p id="register-password-hint" class="mt-1.5 text-sm text-slate-500">{{ PASSWORD_REQUIREMENTS_HINT }}</p>
                <p v-if="formErrors.password" id="register-password-error" class="mt-1 text-sm text-rose-700">{{ formErrors.password }}</p>
            </div>

            <TurnstileChallenge ref="challenge" action="register" />

            <BaseButton type="submit" class="ui-btn-primary min-h-12 w-full" :disabled="isLoading">
                {{ isLoading ? "Creating account…" : "Create account" }}
            </BaseButton>

            <p class="text-xs leading-5 text-slate-500">
                Read how we use your details in our
                <NuxtLink to="/privacy" class="font-semibold text-slate-700 underline">Privacy Policy</NuxtLink>.
            </p>
        </form>

        <template #footer>
            Already have an account?
            <NuxtLink to="/signin" class="font-semibold text-amber-900 hover:underline">Sign in</NuxtLink>
        </template>
    </AuthPage>
</template>
