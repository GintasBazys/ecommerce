<script setup lang="ts">
import type { AuthTab, GuestErrors, LoginErrors, RegisterErrors } from "~/types/checkout"
import type { TurnstileChallengeInstance } from "~/types/forms"

import CheckoutStepPanel from "~/components/Checkout/CheckoutStepPanel.vue"
import PasswordInput from "~/components/Forms/PasswordInput.vue"
import TurnstileChallenge from "~/components/Forms/TurnstileChallenge.vue"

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
    { value: "login", label: "Sign in" },
    { value: "register", label: "Register" },
    { value: "guest", label: "Guest" }
]

const requestUrl = useRequestURL()
const socialIconBaseUrl = computed<string>(() => (import.meta.client ? window.location.origin : requestUrl.origin))
const googleIconUrl = computed<string>(() => `${socialIconBaseUrl.value}/images/google_login_icon.svg`)
const facebookIconUrl = computed<string>(() => `${socialIconBaseUrl.value}/images/facebook_login_icon.svg`)

// The checkout's identity logic runs the security checks for the login and register forms rendered here.
defineExpose({ loginChallenge, registerChallenge })
</script>

<template>
    <CheckoutStepPanel
        :step="1"
        title="Contact"
        :state="identityCompleted ? 'complete' : 'current'"
        :editable="isGuestIdentity"
        edit-label="contact details"
        @edit="emit('change-identity')"
    >
        <template #summary>
            <span class="block">{{ isGuestIdentity ? "Guest checkout" : "Signed in" }}</span>
            <span class="block wrap-anywhere text-slate-950">{{ checkoutIdentity }}</span>
        </template>

        <div class="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="How to continue">
            <button
                v-for="tab in tabs"
                :key="tab.value"
                type="button"
                class="min-h-10 rounded-lg px-2 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden"
                :class="authTab === tab.value ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'"
                :aria-pressed="authTab === tab.value"
                @click="authTab = tab.value"
            >
                {{ tab.label }}
            </button>
        </div>

        <form v-if="authTab === 'guest'" class="mt-5 grid gap-4" novalidate @submit.prevent="emit('submit-guest')">
            <div>
                <label for="checkout-guest-email" class="mb-1.5 block text-sm font-semibold text-slate-950">Email</label>
                <input
                    id="checkout-guest-email"
                    v-model.trim="guestEmail"
                    name="email"
                    type="email"
                    autocomplete="email"
                    inputmode="email"
                    autocapitalize="none"
                    spellcheck="false"
                    class="ui-field"
                    :aria-invalid="guestErrors.email ? 'true' : undefined"
                    :aria-describedby="guestErrors.email ? 'checkout-guest-email-error' : 'checkout-guest-email-hint'"
                />
                <p v-if="guestErrors.email" id="checkout-guest-email-error" class="mt-1.5 text-sm text-rose-700">{{ guestErrors.email }}</p>
                <p v-else id="checkout-guest-email-hint" class="mt-1.5 text-sm text-slate-500">We send the order confirmation to this address.</p>
            </div>

            <button type="submit" class="ui-btn-accent h-12 w-full text-base" :disabled="isSubmitting">
                {{ isSubmitting ? "Continuing..." : "Continue" }}
            </button>
        </form>

        <div v-else-if="authTab === 'login'" class="mt-5 grid gap-4">
            <form class="grid gap-4" novalidate @submit.prevent="emit('submit-login')">
                <div>
                    <label for="checkout-login-email" class="mb-1.5 block text-sm font-semibold text-slate-950">Email</label>
                    <input
                        id="checkout-login-email"
                        v-model.trim="loginEmail"
                        name="email"
                        type="email"
                        autocomplete="email"
                        inputmode="email"
                        autocapitalize="none"
                        spellcheck="false"
                        class="ui-field"
                        :aria-invalid="loginErrors.email ? 'true' : undefined"
                        :aria-describedby="loginErrors.email ? 'checkout-login-email-error' : undefined"
                    />
                    <p v-if="loginErrors.email" id="checkout-login-email-error" class="mt-1.5 text-sm text-rose-700">{{ loginErrors.email }}</p>
                </div>

                <div>
                    <label for="checkout-login-password" class="mb-1.5 block text-sm font-semibold text-slate-950">Password</label>
                    <PasswordInput
                        id="checkout-login-password"
                        v-model="loginPassword"
                        name="password"
                        :invalid="Boolean(loginErrors.password)"
                        :aria-describedby="loginErrors.password ? 'checkout-login-password-error' : undefined"
                    />
                    <p v-if="loginErrors.password" id="checkout-login-password-error" class="mt-1.5 text-sm text-rose-700">{{ loginErrors.password }}</p>
                </div>

                <TurnstileChallenge ref="loginChallenge" action="login" />

                <button type="submit" class="ui-btn-accent h-12 w-full text-base" :disabled="isSubmitting || isAuthLoading">
                    {{ isSubmitting || isAuthLoading ? "Signing in..." : "Sign in and continue" }}
                </button>
            </form>

            <p class="relative text-center text-sm text-slate-500">
                <span class="absolute inset-x-0 top-1/2 h-px bg-slate-200" aria-hidden="true"></span>
                <span class="relative bg-white px-3">or</span>
            </p>

            <div class="grid gap-2 sm:grid-cols-2">
                <button type="button" class="ui-btn-secondary min-h-11 gap-2 rounded-xl" @click="emit('social-login', 'google')">
                    <img :src="googleIconUrl" width="20" height="20" alt="" aria-hidden="true" class="h-5 w-5 shrink-0" />
                    Continue with Google
                </button>
                <button type="button" class="ui-btn-secondary min-h-11 gap-2 rounded-xl" @click="emit('social-login', 'facebook')">
                    <img :src="facebookIconUrl" width="20" height="20" alt="" aria-hidden="true" class="h-5 w-5 shrink-0" />
                    Continue with Facebook
                </button>
            </div>
        </div>

        <form v-else class="mt-5 grid gap-4" novalidate @submit.prevent="emit('submit-register')">
            <div class="grid gap-4 sm:grid-cols-2">
                <div>
                    <label for="checkout-first-name" class="mb-1.5 block text-sm font-semibold text-slate-950">First name</label>
                    <input
                        id="checkout-first-name"
                        v-model="regFirstName"
                        name="given-name"
                        type="text"
                        autocomplete="given-name"
                        class="ui-field"
                        :aria-invalid="registerErrors.first_name ? 'true' : undefined"
                        :aria-describedby="registerErrors.first_name ? 'checkout-first-name-error' : undefined"
                    />
                    <p v-if="registerErrors.first_name" id="checkout-first-name-error" class="mt-1.5 text-sm text-rose-700">{{ registerErrors.first_name }}</p>
                </div>
                <div>
                    <label for="checkout-last-name" class="mb-1.5 block text-sm font-semibold text-slate-950">Last name</label>
                    <input
                        id="checkout-last-name"
                        v-model="regLastName"
                        name="family-name"
                        type="text"
                        autocomplete="family-name"
                        class="ui-field"
                        :aria-invalid="registerErrors.last_name ? 'true' : undefined"
                        :aria-describedby="registerErrors.last_name ? 'checkout-last-name-error' : undefined"
                    />
                    <p v-if="registerErrors.last_name" id="checkout-last-name-error" class="mt-1.5 text-sm text-rose-700">{{ registerErrors.last_name }}</p>
                </div>
            </div>

            <div>
                <label for="checkout-register-email" class="mb-1.5 block text-sm font-semibold text-slate-950">Email</label>
                <input
                    id="checkout-register-email"
                    v-model.trim="regEmail"
                    name="email"
                    type="email"
                    autocomplete="email"
                    inputmode="email"
                    autocapitalize="none"
                    spellcheck="false"
                    class="ui-field"
                    :aria-invalid="registerErrors.email ? 'true' : undefined"
                    :aria-describedby="registerErrors.email ? 'checkout-register-email-error' : undefined"
                />
                <p v-if="registerErrors.email" id="checkout-register-email-error" class="mt-1.5 text-sm text-rose-700">{{ registerErrors.email }}</p>
            </div>

            <div>
                <label for="checkout-register-password" class="mb-1.5 block text-sm font-semibold text-slate-950">Password</label>
                <PasswordInput
                    id="checkout-register-password"
                    v-model="regPassword"
                    name="new-password"
                    autocomplete="new-password"
                    :invalid="Boolean(registerErrors.password)"
                    :aria-describedby="registerErrors.password ? 'checkout-register-password-error' : undefined"
                />
                <p v-if="registerErrors.password" id="checkout-register-password-error" class="mt-1.5 text-sm text-rose-700">{{ registerErrors.password }}</p>
            </div>

            <TurnstileChallenge ref="registerChallenge" action="register" />

            <button type="submit" class="ui-btn-accent h-12 w-full text-base" :disabled="isSubmitting || isAuthLoading">
                {{ isSubmitting || isAuthLoading ? "Creating account..." : "Create account and continue" }}
            </button>
        </form>
    </CheckoutStepPanel>
</template>
