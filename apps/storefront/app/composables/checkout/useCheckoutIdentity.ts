import type { ComputedRef, Ref, ShallowRef } from "vue"
import type { useCustomerAuth } from "~/composables/auth/useCustomerAuth"
import type { CheckoutAccountStepInstance, CheckoutCart, GuestErrors, LoginErrors, RegisterErrors } from "~/types/checkout"
import type { TurnstileChallengeInstance } from "~/types/forms"

import { REGISTER_FAILED_MESSAGE } from "~/composables/auth/useCustomerAuth"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { checkoutEmailRules, checkoutNewPasswordRules, checkoutPasswordRules, checkoutAddressRules, clearValidationErrors, runValidationRules } from "~/utils/checkoutValidation"
import { API_ERROR_CODES } from "~~/shared/api-errors"

type CheckoutAuth = ReturnType<typeof useCustomerAuth>
type CartStore = ReturnType<typeof useCartStore>

export function useCheckoutIdentity(options: {
    auth: CheckoutAuth
    cart: Ref<CheckoutCart | null | undefined>
    cartStore: CartStore
    checkoutAccountStep: Ref<CheckoutAccountStepInstance | null>
    checkoutEmail: ComputedRef<string>
    isAuthenticated: ComputedRef<boolean>
    loadSavedAddresses: () => Promise<void>
    goToAddressStep: () => Promise<void>
    errorMessage: ShallowRef<string | null>
    isSubmitting: ShallowRef<boolean>
}) {
    const localePath = useLocalePath()
    const { t } = useNuxtApp().$i18n
    const { apiErrorMessage, translateApiMessage } = useApiErrorMessage()
    const translateKey = (key: string): string => translateApiMessage({ key })
    // Guest comes first: requiring an account is a common reason shoppers leave checkout.
    const authTab = shallowRef<"login" | "register" | "guest">("guest")
    const isEditingIdentity = shallowRef<boolean>(false)
    const hasExplicitGuestIdentity = shallowRef<boolean>(false)
    const guestCheckoutEmailCookie = useCookie<string | null>("checkout_guest_email", { sameSite: "lax", path: "/" })

    const loginEmail = shallowRef<string>("")
    const loginPassword = shallowRef<string>("")
    const regFirstName = shallowRef<string>("")
    const regLastName = shallowRef<string>("")
    const regEmail = shallowRef<string>("")
    const regPassword = shallowRef<string>("")
    const guestEmail = shallowRef<string>("")

    const loginErrors = reactive<LoginErrors>({ email: "", password: "" })
    const registerErrors = reactive<RegisterErrors>({ first_name: "", last_name: "", email: "", password: "" })
    const guestErrors = reactive<GuestErrors>({ email: "" })

    const hasPersistedGuestIdentity = computed<boolean>(() => Boolean(options.checkoutEmail.value && guestCheckoutEmailCookie.value === options.checkoutEmail.value))
    const isGuestIdentity = computed<boolean>(
        () =>
            !options.isAuthenticated.value &&
            (hasExplicitGuestIdentity.value || hasPersistedGuestIdentity.value || (!options.cart.value?.customer_id && !!options.checkoutEmail.value))
    )
    const identityCompleted = computed<boolean>(() => options.isAuthenticated.value || isGuestIdentity.value)
    const shouldShowIdentityReady = computed<boolean>(() => identityCompleted.value && !(isGuestIdentity.value && isEditingIdentity.value))

    function validateLoginForm(): boolean {
        clearValidationErrors(loginErrors)
        loginErrors.email = runValidationRules(loginEmail.value, checkoutEmailRules, translateKey)
        loginErrors.password = runValidationRules(loginPassword.value, checkoutPasswordRules, translateKey)
        return !loginErrors.email && !loginErrors.password
    }

    function validateRegisterForm(): boolean {
        clearValidationErrors(registerErrors)
        registerErrors.first_name = runValidationRules(regFirstName.value, [checkoutAddressRules.required], translateKey)
        registerErrors.last_name = runValidationRules(regLastName.value, [checkoutAddressRules.required], translateKey)
        registerErrors.email = runValidationRules(regEmail.value, checkoutEmailRules, translateKey)
        registerErrors.password = runValidationRules(regPassword.value, checkoutNewPasswordRules, translateKey)

        return !Object.values(registerErrors).some(Boolean)
    }

    function validateGuestForm(): boolean {
        clearValidationErrors(guestErrors)
        guestErrors.email = runValidationRules(guestEmail.value, checkoutEmailRules, translateKey)
        return !guestErrors.email
    }

    function returnToAccountOptions(): void {
        options.errorMessage.value = null
        authTab.value = "guest"
        isEditingIdentity.value = true
        hasExplicitGuestIdentity.value = false
        guestCheckoutEmailCookie.value = null
    }

    async function attachCustomerToCheckoutCart(): Promise<void> {
        if (!options.cart.value?.id) {
            return
        }

        await $fetch("/api/account/assign-customer", {
            method: "POST",
            credentials: "include",
            body: { cartId: options.cart.value.id }
        })
        await options.cartStore.loadCart()
    }

    async function handleCheckoutLogin(): Promise<void> {
        if (!validateLoginForm()) {
            return
        }

        options.errorMessage.value = null
        options.isSubmitting.value = true

        try {
            const challenge = options.checkoutAccountStep.value?.loginChallenge
            const turnstileToken = await challenge?.getToken()

            if (!turnstileToken) {
                return
            }

            const loggedInCustomer = await options.auth.login(loginEmail.value, loginPassword.value, { loadCart: false, turnstileToken })

            if (!loggedInCustomer) {
                challenge?.reset()
                handleLoginFailure(challenge)
                return
            }

            hasExplicitGuestIdentity.value = false
            guestCheckoutEmailCookie.value = null
            await attachCustomerToCheckoutCart()
            await options.loadSavedAddresses()
            await options.goToAddressStep()
        } finally {
            options.isSubmitting.value = false
        }
    }

    function handleLoginFailure(challenge: TurnstileChallengeInstance | null | undefined): void {
        if (options.auth.errorCode.value === API_ERROR_CODES.verificationFailed) {
            challenge?.showVerificationFailed()
            return
        }

        if (options.auth.errorCode.value === API_ERROR_CODES.invalidCredentials) {
            loginErrors.email = t("api.signIn.invalidCredentials")
            loginErrors.password = t("api.signIn.invalidCredentials")
            return
        }

        options.errorMessage.value = options.auth.error.value ?? t("auth.signInFailed")
    }

    async function handleCheckoutSocialLogin(provider: "google" | "facebook"): Promise<void> {
        await options.auth.startSocialLogin(provider, localePath("/checkout"))
    }

    async function submitRegister(): Promise<void> {
        if (!validateRegisterForm()) {
            return
        }

        options.errorMessage.value = null
        options.isSubmitting.value = true

        try {
            const challenge = options.checkoutAccountStep.value?.registerChallenge
            const turnstileToken = await challenge?.getToken()

            if (!turnstileToken) {
                return
            }

            const registeredCustomer = await options.auth.register(
                {
                    email: regEmail.value,
                    password: regPassword.value,
                    first_name: regFirstName.value,
                    last_name: regLastName.value,
                    turnstileToken
                },
                { loadCart: false }
            )

            if (!registeredCustomer) {
                challenge?.reset()

                if (options.auth.errorCode.value === API_ERROR_CODES.verificationFailed) {
                    challenge?.showVerificationFailed()
                } else {
                    options.errorMessage.value = options.auth.error.value ?? t(REGISTER_FAILED_MESSAGE)
                }

                return
            }

            hasExplicitGuestIdentity.value = false
            guestCheckoutEmailCookie.value = null
            await attachCustomerToCheckoutCart()
            await options.loadSavedAddresses()
            await options.goToAddressStep()
        } finally {
            options.isSubmitting.value = false
        }
    }

    async function submitGuest(): Promise<void> {
        if (!validateGuestForm()) {
            return
        }

        options.errorMessage.value = null
        options.isSubmitting.value = true

        try {
            await $fetch("/api/cart/set-guest", {
                method: "POST",
                credentials: "include",
                body: { email: guestEmail.value }
            })

            await options.cartStore.loadCart()
            hasExplicitGuestIdentity.value = true
            guestCheckoutEmailCookie.value = guestEmail.value
            isEditingIdentity.value = false
            await options.goToAddressStep()
        } catch (error: unknown) {
            options.errorMessage.value = apiErrorMessage(error, t("checkout.account.guestFailed"))
        } finally {
            options.isSubmitting.value = false
        }
    }

    function syncGuestIdentityCookie(): void {
        if (options.isAuthenticated.value || !options.checkoutEmail.value || guestCheckoutEmailCookie.value !== options.checkoutEmail.value) {
            guestCheckoutEmailCookie.value = null
        }

        hasExplicitGuestIdentity.value = guestCheckoutEmailCookie.value === options.checkoutEmail.value
        isEditingIdentity.value = false
    }

    return {
        authTab,
        isEditingIdentity,
        hasExplicitGuestIdentity,
        guestCheckoutEmailCookie,
        loginEmail,
        loginPassword,
        regFirstName,
        regLastName,
        regEmail,
        regPassword,
        guestEmail,
        loginErrors,
        registerErrors,
        guestErrors,
        isGuestIdentity,
        identityCompleted,
        shouldShowIdentityReady,
        returnToAccountOptions,
        handleCheckoutLogin,
        handleCheckoutSocialLogin,
        submitRegister,
        submitGuest,
        syncGuestIdentityCookie
    }
}
