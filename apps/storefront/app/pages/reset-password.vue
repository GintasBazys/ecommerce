<script setup lang="ts">
import type { TurnstileChallengeInstance } from "~/types/forms"

import AuthPage from "~/components/Auth/AuthPage.vue"
import PasswordInput from "~/components/Forms/PasswordInput.vue"
import TurnstileChallenge from "~/components/Forms/TurnstileChallenge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { useTurnstileSubmit } from "~/composables/shared/useTurnstileSubmit"
import { focusFirstInvalidField } from "~/utils/focusFirstInvalidField"
import { getPasswordError, MIN_PASSWORD_LENGTH, PASSWORD_REQUIREMENTS_HINT } from "~~/shared/validation"

const { $api } = useNuxtApp()

const { t } = useI18n()
const { apiErrorMessage, translateMessage } = useApiErrorMessage()

const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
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
    title: `${t("auth.reset.title")} | Medusa Commerce`,
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})

const RESET_FAILED_MESSAGE = t("auth.reset.failed")

function validatePassword(): boolean {
    const errorKey = getPasswordError(password.value)
    passwordError.value = errorKey ? translateMessage(errorKey) : ""
    return !passwordError.value
}

async function handleSubmit(event: Event): Promise<void> {
    errorMessage.value = ""
    successMessage.value = ""

    if (!token.value || !email.value) {
        errorMessage.value = t("auth.reset.invalidLink")
        return
    }

    if (!validatePassword()) {
        void focusFirstInvalidField(event.currentTarget)
        return
    }

    try {
        await submit(async (turnstileToken) => {
            const payload = await $api<{ success?: boolean }>("/api/account/reset-password", {
                method: "POST",
                body: { token: token.value, email: email.value, password: password.value, turnstileToken }
            })

            if (!payload.success) {
                errorMessage.value = RESET_FAILED_MESSAGE
                return
            }

            successMessage.value = t("auth.reset.success")
            await router.replace({ path: route.path, query: {} })

            redirectTimer.value = setTimeout(() => {
                void router.push(localePath("/signin"))
            }, 1500)
        })
    } catch (error: unknown) {
        // The API's own message (e.g. an expired link) when it sent one; a generic one for network or server errors.
        errorMessage.value = apiErrorMessage(error, RESET_FAILED_MESSAGE)
    }
}

onBeforeUnmount(() => {
    if (redirectTimer.value) {
        clearTimeout(redirectTimer.value)
    }
})
</script>

<template>
    <AuthPage :title="$t('auth.reset.title')" :intro="$t('auth.reset.intro')">
        <div v-if="successMessage" class="rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm text-success-800" role="status">
            {{ successMessage }}
        </div>

        <form v-else class="grid gap-4" novalidate @submit.prevent="handleSubmit">
            <p v-if="email" class="text-sm text-ink-muted">
                {{ $t("auth.reset.account") }} <span class="font-semibold text-ink-primary">{{ email }}</span>
            </p>

            <PasswordInput
                id="reset-password"
                v-model="password"
                :label="$t('auth.reset.newPassword')"
                autocomplete="new-password"
                :hint="$t(PASSWORD_REQUIREMENTS_HINT, { min: MIN_PASSWORD_LENGTH })"
                :error="passwordError"
                required
            />

            <TurnstileChallenge ref="challenge" action="password_update" />

            <p v-if="errorMessage" class="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700" role="alert">
                {{ errorMessage }}
            </p>

            <BaseButton type="submit" variant="primary" class="min-h-12 w-full" :disabled="isLoading">
                {{ isLoading ? $t("common.saving") : $t("auth.reset.submit") }}
            </BaseButton>
        </form>

        <template #footer>
            <NuxtLinkLocale to="/signin" class="font-semibold text-accent-900 hover:underline">{{ $t("auth.backToSignIn") }}</NuxtLinkLocale>
        </template>
    </AuthPage>
</template>
