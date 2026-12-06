<script setup lang="ts">

import AuthPage from "~/components/Auth/AuthPage.vue"
import PasswordInput from "~/components/Forms/PasswordInput.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { focusFirstInvalidField } from "~/utils/focusFirstInvalidField"
import { getApiErrorMessage } from "~~/shared/api-errors"
import { MIN_PASSWORD_LENGTH } from "~~/shared/validation"

const route = useRoute()
const router = useRouter()
const { localizedPath } = useLocalizedPath()
const token = computed<string>(() => String(route.query.token || "").trim())
const email = computed<string>(() => String(route.query.email || "").trim())
const password = ref<string>("")
const passwordError = ref<string>("")
const errorMessage = ref<string>("")
const successMessage = ref<string>("")
const isLoading = ref<boolean>(false)
const redirectTimer = ref<ReturnType<typeof setTimeout> | null>(null)

useHead({
    title: "Choose a new password | Medusa Commerce",
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})

const RESET_FAILED_MESSAGE = "Could not reset password. Please request a new reset link and try again."

function validatePassword(): boolean {
    passwordError.value = ""

    if (!password.value) {
        passwordError.value = "Password is required"
        return false
    }

    if (password.value.length < MIN_PASSWORD_LENGTH) {
        passwordError.value = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
        return false
    }

    return true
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

    isLoading.value = true

    try {
        const payload = await $fetch<{ success?: boolean; message?: string }>("/api/account/reset-password", {
            method: "POST",
            body: { token: token.value, email: email.value, password: password.value }
        })

        if (!payload.success) {
            errorMessage.value = payload.message || RESET_FAILED_MESSAGE
            return
        }

        successMessage.value = "Your password has been changed. Taking you to sign in…"
        await router.replace({ path: route.path, query: {} })

        redirectTimer.value = setTimeout(() => {
            void router.push(localizedPath("/signin"))
        }, 1500)
    } catch (error: unknown) {
        // The API's own message (e.g. an expired link) when it sent one; a generic one for network or server errors.
        errorMessage.value = getApiErrorMessage(error, RESET_FAILED_MESSAGE)
    } finally {
        isLoading.value = false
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
        <div v-if="successMessage" class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
            {{ successMessage }}
        </div>

        <form v-else class="grid gap-4" novalidate @submit.prevent="handleSubmit">
            <p v-if="email" class="text-sm text-slate-600">
                Account: <span class="font-semibold text-slate-950">{{ email }}</span>
            </p>

            <div>
                <label for="reset-password" class="mb-1.5 block text-sm font-semibold text-slate-950">New password</label>
                <PasswordInput
                    id="reset-password"
                    v-model="password"
                    autocomplete="new-password"
                    :invalid="Boolean(passwordError)"
                    :aria-describedby="passwordError ? 'reset-password-hint reset-password-error' : 'reset-password-hint'"
                    required
                />
                <p id="reset-password-hint" class="mt-1.5 text-sm text-slate-500">At least {{ MIN_PASSWORD_LENGTH }} characters.</p>
                <p v-if="passwordError" id="reset-password-error" class="mt-1 text-sm text-rose-700">{{ passwordError }}</p>
            </div>

            <p v-if="errorMessage" class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
                {{ errorMessage }}
            </p>

            <BaseButton type="submit" class="ui-btn-primary min-h-12 w-full" :disabled="isLoading">
                {{ isLoading ? "Saving…" : "Save new password" }}
            </BaseButton>
        </form>

        <template #footer>
            <NuxtLink :to="localizedPath('/signin')" class="font-semibold text-amber-900 hover:underline">Back to sign in</NuxtLink>
        </template>
    </AuthPage>
</template>
