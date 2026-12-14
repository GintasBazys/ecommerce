<script setup lang="ts">
import type { TurnstileChallengeInstance } from "~/types/forms"

import AuthPage from "~/components/Auth/AuthPage.vue"
import PasswordInput from "~/components/Forms/PasswordInput.vue"
import TurnstileChallenge from "~/components/Forms/TurnstileChallenge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { useTurnstileSubmit } from "~/composables/shared/useTurnstileSubmit"
import { focusFirstInvalidField } from "~/utils/focusFirstInvalidField"
import { getApiErrorMessage } from "~~/shared/api-errors"
import { getPasswordError, PASSWORD_REQUIREMENTS_HINT } from "~~/shared/validation"

const route = useRoute()
const router = useRouter()
const token = computed<string>(() => String(route.query.token || "").trim())
const email = computed<string>(() => String(route.query.email || "").trim())
const password = ref<string>("")
const passwordError = ref<string>("")
const errorMessage = ref<string>("")
const successMessage = ref<string>("")
const challenge = useTemplateRef<TurnstileChallengeInstance>("challenge")
const { pending: isLoading, submit } = useTurnstileSubmit(challenge)
const redirectTimer = ref<ReturnType<typeof setTimeout> | null>(null)

useHead({
    title: "Choose a new password | Medusa Commerce",
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})

const RESET_FAILED_MESSAGE = "Could not reset password. Please request a new reset link and try again."

function validatePassword(): boolean {
    passwordError.value = getPasswordError(password.value)
    return !passwordError.value
}

async function handleSubmit(event: Event): Promise<void> {
    errorMessage.value = ""
    successMessage.value = ""

    if (!token.value || !email.value) {
        errorMessage.value = "This reset link is invalid or incomplete. Please request a new password reset email."
        return
    }

    if (!validatePassword()) {
        void focusFirstInvalidField(event.currentTarget)
        return
    }

    try {
        await submit(async (turnstileToken) => {
            const payload = await $fetch<{ success?: boolean; message?: string }>("/api/account/reset-password", {
                method: "POST",
                body: { token: token.value, email: email.value, password: password.value, turnstileToken }
            })

            if (!payload.success) {
                errorMessage.value = payload.message || RESET_FAILED_MESSAGE
                return
            }

            successMessage.value = "Your password has been changed. Taking you to sign in…"
            await router.replace({ path: route.path, query: {} })

            redirectTimer.value = setTimeout(() => {
                void router.push("/signin")
            }, 1500)
        })
    } catch (error: unknown) {
        // The API's own message (e.g. an expired link) when it sent one; a generic one for network or server errors.
        errorMessage.value = getApiErrorMessage(error, RESET_FAILED_MESSAGE)
    }
}

onBeforeUnmount(() => {
    if (redirectTimer.value) {
        clearTimeout(redirectTimer.value)
    }
})
</script>

<template>
    <AuthPage title="Choose a new password" intro="Enter a new password for your account. You will sign in with it next.">
        <div v-if="successMessage" class="rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm text-success-800" role="status">
            {{ successMessage }}
        </div>

        <form v-else class="grid gap-4" novalidate @submit.prevent="handleSubmit">
            <p v-if="email" class="text-sm text-ink-muted">
                Account: <span class="font-semibold text-ink-primary">{{ email }}</span>
            </p>

            <div>
                <label for="reset-password" class="mb-1.5 block text-sm font-semibold text-ink-primary">New password</label>
                <PasswordInput
                    id="reset-password"
                    v-model="password"
                    autocomplete="new-password"
                    :invalid="Boolean(passwordError)"
                    :aria-describedby="passwordError ? 'reset-password-hint reset-password-error' : 'reset-password-hint'"
                    required
                />
                <p id="reset-password-hint" class="mt-1.5 text-sm text-ink-subtle">{{ PASSWORD_REQUIREMENTS_HINT }}</p>
                <p v-if="passwordError" id="reset-password-error" class="mt-1 text-sm text-danger-700">{{ passwordError }}</p>
            </div>

            <TurnstileChallenge ref="challenge" action="password_update" />

            <p v-if="errorMessage" class="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700" role="alert">
                {{ errorMessage }}
            </p>

            <BaseButton type="submit" class="ui-btn-primary min-h-12 w-full" :disabled="isLoading">
                {{ isLoading ? "Saving…" : "Save new password" }}
            </BaseButton>
        </form>

        <template #footer>
            <NuxtLink to="/signin" class="font-semibold text-accent-900 hover:underline">Back to sign in</NuxtLink>
        </template>
    </AuthPage>
</template>
