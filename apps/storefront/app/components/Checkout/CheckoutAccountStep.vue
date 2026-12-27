<script setup lang="ts">
import type { AuthTab, GuestErrors, LoginErrors, RegisterErrors } from "~/types/checkout"
import type { TurnstileChallengeInstance } from "~/types/forms"

import CheckoutStepPanel from "~/components/Checkout/CheckoutStepPanel.vue"
import BaseInput from "~/components/Forms/BaseInput.vue"
import PasswordInput from "~/components/Forms/PasswordInput.vue"
import TurnstileChallenge from "~/components/Forms/TurnstileChallenge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { focusFirstInvalidField } from "~/utils/focusFirstInvalidField"
import { MIN_PASSWORD_LENGTH, PASSWORD_REQUIREMENTS_HINT } from "~~/shared/validation"

const { t } = useI18n()

// Step 1: sign in, create an account or continue as a guest. The form values are v-models bound to the
// checkout identity composable, which validates and submits them.
defineProps<{
    identityCompleted: boolean
    isGuestIdentity: boolean
    checkoutIdentity: string
    loginErrors: LoginErrors
    registerErrors: RegisterErrors
    guestErrors: GuestErrors
    isSubmitting: boolean
    isAuthLoading: boolean
}>()

const authTab = defineModel<AuthTab>("authTab", { required: true })
// Emails are trimmed as typed (v-model.trim); passwords are kept exactly as entered.
const loginEmail = defineModel<string>("loginEmail", { required: true })
const loginPassword = defineModel<string>("loginPassword", { required: true })
const regFirstName = defineModel<string>("regFirstName", { required: true })
const regLastName = defineModel<string>("regLastName", { required: true })
const regEmail = defineModel<string>("regEmail", { required: true })
const regPassword = defineModel<string>("regPassword", { required: true })
const guestEmail = defineModel<string>("guestEmail", { required: true })

const emit = defineEmits<{
    "submit-login": []
    "submit-register": []
    "submit-guest": []
    "social-login": [provider: "google" | "facebook"]
    "change-identity": []
}>()

const loginChallenge = useTemplateRef<TurnstileChallengeInstance>("loginChallenge")
const registerChallenge = useTemplateRef<TurnstileChallengeInstance>("registerChallenge")

const tabs: { value: AuthTab; label: string }[] = [
    { value: "guest", label: t("checkout.account.guest") },
    { value: "login", label: t("nav.signIn") },
    { value: "register", label: t("checkout.account.register") }
]

// The checkout's identity logic checks the form as it handles the event, so what it found is marked when this looks for it.
function submit(event: Event): void {
    if (authTab.value === "guest") {
        emit("submit-guest")
    } else if (authTab.value === "login") {
        emit("submit-login")
    } else {
        emit("submit-register")
    }

    void focusFirstInvalidField(event.currentTarget)
}

// The checkout's identity logic runs the security checks for the login and register forms rendered here.
defineExpose({ loginChallenge, registerChallenge })
</script>

<template>
    <CheckoutStepPanel
        :step="1"
        :title="$t('checkout.account.title')"
        :state="identityCompleted ? 'complete' : 'current'"
        :editable="isGuestIdentity"
        :edit-label="$t('checkout.account.editLabel')"
        @edit="emit('change-identity')"
    >
        <template #summary>
            <span class="block">{{ isGuestIdentity ? $t("checkout.account.guest") : $t("checkout.account.signedIn") }}</span>
            <span class="block wrap-anywhere text-ink-primary">{{ checkoutIdentity }}</span>
        </template>

        <div class="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1" role="group" :aria-label="$t('checkout.account.howToContinue')">
            <button
                v-for="tab in tabs"
                :key="tab.value"
                type="button"
                class="min-h-10 rounded-lg px-2 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                :class="authTab === tab.value ? 'bg-white text-ink-primary shadow-sm' : 'text-ink-muted hover:text-ink-primary'"
                :aria-pressed="authTab === tab.value"
                @click="authTab = tab.value"
            >
                {{ tab.label }}
            </button>
        </div>

        <form v-if="authTab === 'guest'" class="mt-5 grid gap-4" novalidate @submit.prevent="submit">
            <BaseInput
                id="checkout-guest-email"
                v-model.trim="guestEmail"
                :label="$t('common.email')"
                name="email"
                type="email"
                autocomplete="email"
                inputmode="email"
                autocapitalize="none"
                spellcheck="false"
                :hint="guestErrors.email ? '' : $t('checkout.account.emailHint')"
                :error="guestErrors.email"
            />

            <BaseButton type="submit" variant="accent" class="h-12 w-full text-base" :disabled="isSubmitting">
                {{ isSubmitting ? $t("checkout.continuing") : $t("checkout.continue") }}
            </BaseButton>
        </form>

        <div v-else-if="authTab === 'login'" class="mt-5 grid gap-4">
            <form class="grid gap-4" novalidate @submit.prevent="submit">
                <BaseInput
                    id="checkout-login-email"
                    v-model.trim="loginEmail"
                    :label="$t('common.email')"
                    name="email"
                    type="email"
                    autocomplete="email"
                    inputmode="email"
                    autocapitalize="none"
                    spellcheck="false"
                    :error="loginErrors.email"
                />

                <PasswordInput id="checkout-login-password" v-model="loginPassword" :label="$t('common.password')" name="password" :error="loginErrors.password" />

                <TurnstileChallenge ref="loginChallenge" action="login" />

                <BaseButton type="submit" variant="accent" class="h-12 w-full text-base" :disabled="isSubmitting || isAuthLoading">
                    {{ isSubmitting || isAuthLoading ? $t("auth.signingIn") : $t("checkout.account.signInContinue") }}
                </BaseButton>
            </form>

            <p class="relative text-center text-sm text-ink-subtle">
                <span class="absolute inset-x-0 top-1/2 h-px bg-slate-200" aria-hidden="true"></span>
                <span class="relative bg-white px-3">{{ $t("auth.or") }}</span>
            </p>

            <div class="grid gap-2 sm:grid-cols-2">
                <BaseButton variant="secondary" class="gap-2 rounded-xl" @click="emit('social-login', 'google')">
                    <img src="/images/google_login_icon.svg" width="20" height="20" alt="" aria-hidden="true" class="h-5 w-5 shrink-0" />
                    {{ $t("auth.continueWith", { provider: "Google" }) }}
                </BaseButton>
                <BaseButton variant="secondary" class="gap-2 rounded-xl" @click="emit('social-login', 'facebook')">
                    <img src="/images/facebook_login_icon.svg" width="20" height="20" alt="" aria-hidden="true" class="h-5 w-5 shrink-0" />
                    {{ $t("auth.continueWith", { provider: "Facebook" }) }}
                </BaseButton>
            </div>
        </div>

        <form v-else class="mt-5 grid gap-4" novalidate @submit.prevent="submit">
            <div class="grid gap-4 sm:grid-cols-2">
                <BaseInput
                    id="checkout-first-name"
                    v-model="regFirstName"
                    :label="$t('common.firstName')"
                    name="given-name"
                    type="text"
                    autocomplete="given-name"
                    :error="registerErrors.first_name"
                />
                <BaseInput
                    id="checkout-last-name"
                    v-model="regLastName"
                    :label="$t('common.lastName')"
                    name="family-name"
                    type="text"
                    autocomplete="family-name"
                    :error="registerErrors.last_name"
                />
            </div>

            <BaseInput
                id="checkout-register-email"
                v-model.trim="regEmail"
                :label="$t('common.email')"
                name="email"
                type="email"
                autocomplete="email"
                inputmode="email"
                autocapitalize="none"
                spellcheck="false"
                :error="registerErrors.email"
            />

            <PasswordInput
                id="checkout-register-password"
                v-model="regPassword"
                :label="$t('common.password')"
                name="new-password"
                autocomplete="new-password"
                :hint="$t(PASSWORD_REQUIREMENTS_HINT, { min: MIN_PASSWORD_LENGTH })"
                :error="registerErrors.password"
            />

            <TurnstileChallenge ref="registerChallenge" action="register" />

            <BaseButton type="submit" variant="accent" class="h-12 w-full text-base" :disabled="isSubmitting || isAuthLoading">
                {{ isSubmitting || isAuthLoading ? $t("auth.creatingAccount") : $t("checkout.account.registerContinue") }}
            </BaseButton>
        </form>
    </CheckoutStepPanel>
</template>
