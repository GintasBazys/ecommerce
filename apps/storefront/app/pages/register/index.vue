<script setup lang="ts">
import type { CustomerResponseInterface } from "@/types/interfaces"
import type { TurnstileWidgetInstance } from "~/types/forms"

import AuthPage from "~/components/Auth/AuthPage.vue"
import PasswordInput from "~/components/Forms/PasswordInput.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { usePostHog } from "~/composables/analytics/usePostHog"
import { useSnackbar } from "~/composables/shared/useSnackbar"

useHead({
    title: "Create an account | Medusa Commerce",
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})

definePageMeta({
    layout: "default"
})

const router = useRouter()
const config = useRuntimeConfig()
const { localizedPath } = useLocalizedPath()
const posthog = usePostHog()
const customerStore = useCustomerStore()
const turnstileSiteKey = computed<string>(() => String(config.public.TURNSTILE_SITE_KEY || ""))
const turnstileToken = ref<string>("")
const turnstileResetKey = ref<number>(0)
const showTurnstileVerification = ref<boolean>(false)

const turnstileWidget = ref<TurnstileWidgetInstance | null>(null)

const isLoading = ref<boolean>(false)
const { showSnackbar } = useSnackbar()

const firstName = ref<string>("")
const lastName = ref<string>("")
const email = ref<string>("")
const password = ref<string>("")
const formErrors = ref<{ firstName: string; lastName: string; email: string; password: string; verification: string }>({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    verification: ""
})

function showNotification(message: string, tone: "success" | "error"): void {
    showSnackbar(message, tone)
}

function resetTurnstile(): void {
    turnstileToken.value = ""
    turnstileResetKey.value += 1
}

function handleTurnstileToken(token: string): void {
    turnstileToken.value = token
    formErrors.value.verification = ""
}

function handleTurnstileError(message: string): void {
    turnstileToken.value = ""
    formErrors.value.verification = message
}

function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function validateForm(): boolean {
    formErrors.value = {
        firstName: "",
        lastName: "",
        email: "",
        password: "",
        verification: ""
    }

    let isValid = true

    if (!firstName.value.trim()) {
        formErrors.value.firstName = "First name is required"
        isValid = false
    }

    if (!lastName.value.trim()) {
        formErrors.value.lastName = "Last name is required"
        isValid = false
    }

    if (!email.value.trim()) {
        formErrors.value.email = "Email is required"
        isValid = false
    } else if (!isValidEmail(email.value)) {
        formErrors.value.email = "Enter a valid email address"
        isValid = false
    }

    if (!password.value) {
        formErrors.value.password = "Password is required"
        isValid = false
    } else if (password.value.length < 6) {
        formErrors.value.password = "Password must be at least 6 characters"
        isValid = false
    }

    if (!turnstileSiteKey.value) {
        formErrors.value.verification = "Security verification is currently unavailable. Please try again later."
        isValid = false
    }

    return isValid
}

function getErrorMessage(error: unknown): string {
    if (error && typeof error === "object") {
        const data = "data" in error ? error.data : undefined

        if (data && typeof data === "object" && "statusMessage" in data && typeof data.statusMessage === "string") {
            if (data.statusMessage === "Verification failed" || data.statusMessage === "Security verification failed") {
                return "Security verification failed. Please complete the challenge and try again."
            }

            return data.statusMessage
        }
    }

    return "We could not create your account. Check your details and try again."
}

async function handleRegister(): Promise<void> {
    if (isLoading.value) {
        return
    }

    if (!validateForm()) {
        return
    }

    isLoading.value = true

    try {
        if (!turnstileToken.value) {
            showTurnstileVerification.value = true
            await nextTick()

            try {
                turnstileToken.value = await turnstileWidget.value?.execute() || ""
            } catch (error) {
                formErrors.value.verification =
                    error instanceof Error ? error.message : "Security verification failed. Please complete the challenge and try again."
                return
            }

            if (!turnstileToken.value) {
                formErrors.value.verification = "Security verification failed. Please complete the challenge and try again."
                return
            }
        }

        const response = await $fetch<CustomerResponseInterface>("/api/account/register", {
            method: "POST",
            body: {
                email: email.value,
                password: password.value,
                first_name: firstName.value,
                last_name: lastName.value,
                turnstileToken: turnstileToken.value
            }
        })

        customerStore.setCustomer(response.customer)
        posthog?.identify(email.value, {
            email: email.value,
            first_name: firstName.value,
            last_name: lastName.value
        })
        posthog?.capture("user_registered", { email: email.value })
        await router.push(localizedPath("/"))
    } catch (error: unknown) {
        console.error("Register failed:", error)
        showNotification(getErrorMessage(error), "error")
        resetTurnstile()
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
                <p v-if="formErrors.email" id="register-email-error" class="mt-1.5 text-sm text-rose-700">{{ formErrors.email }}</p>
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
                <p id="register-password-hint" class="mt-1.5 text-sm text-slate-500">At least 6 characters.</p>
                <p v-if="formErrors.password" id="register-password-error" class="mt-1 text-sm text-rose-700">{{ formErrors.password }}</p>
            </div>

            <div v-if="showTurnstileVerification || formErrors.verification">
                <FormsTurnstileWidget
                    v-if="showTurnstileVerification"
                    ref="turnstileWidget"
                    :site-key="turnstileSiteKey"
                    action="register"
                    appearance="execute"
                    execution="execute"
                    :reset-key="turnstileResetKey"
                    :model-value="turnstileToken"
                    @update:model-value="handleTurnstileToken"
                    @error="handleTurnstileError"
                    @expired="handleTurnstileError"
                />
                <p v-if="formErrors.verification" class="mt-1.5 text-sm text-rose-700" role="alert">{{ formErrors.verification }}</p>
            </div>

            <BaseButton type="submit" class="ui-btn-primary min-h-12 w-full" :disabled="isLoading">
                {{ isLoading ? "Creating account…" : "Create account" }}
            </BaseButton>

            <p class="text-xs leading-5 text-slate-500">
                Read how we use your details in our
                <NuxtLink :to="localizedPath('/privacy')" class="font-semibold text-slate-700 underline">Privacy Policy</NuxtLink>.
            </p>
        </form>

        <template #footer>
            Already have an account?
            <NuxtLink :to="localizedPath('/signin')" class="font-semibold text-amber-900 hover:underline">Sign in</NuxtLink>
        </template>
    </AuthPage>
</template>
