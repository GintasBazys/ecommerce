import type { CustomerDTO } from "@medusajs/types"
import type { SocialProvider } from "~~/shared/social-providers"

import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { type ApiErrorCode, getApiErrorCode } from "~~/shared/api-errors"

export const SOCIAL_AUTH_REDIRECT_KEY = "social-auth:redirect-path"
export const SOCIAL_AUTH_PROVIDER_KEY = "social-auth:provider"

// Message keys (i18n/locales) for failures the server does not describe.
export const REGISTER_FAILED_MESSAGE = "auth.registerFailed"

export function useCustomerAuth() {
    const { $api } = useNuxtApp()
    const customerStore = useCustomerStore()
    const cartStore = useCartStore()
    const wishlistStore = useWishlistStore()
    const { t } = useNuxtApp().$i18n
    const { apiErrorMessage } = useApiErrorMessage()

    const loading = ref<boolean>(false)
    const error = ref<string | null>(null)
    // Set with error when an account route reports a known failure (wrong credentials, failed verification).
    const errorCode = ref<ApiErrorCode | null>(null)

    function clearError() {
        error.value = null
        errorCode.value = null
    }

    async function fetchMe() {
        loading.value = true
        error.value = null
        try {
            const res = await $api<{ success: boolean; customer: CustomerDTO | null }>("/api/account/me", {
                credentials: "include"
            })
            customerStore.setCustomer(res.customer)

            if (res.customer) {
                await wishlistStore.loadWishlist()
            } else {
                wishlistStore.clearWishlist()
            }

            return res.customer
        } catch (e) {
            error.value = apiErrorMessage(e, t("auth.loadAccountFailed"))
            return null
        } finally {
            loading.value = false
        }
    }

    // After signing in or registering: what the shopper put in the cart as a guest becomes theirs.
    async function startCustomerSession(customer: CustomerDTO): Promise<void> {
        customerStore.setCustomer(customer)
        // A failed load keeps the items it finds, which could be another customer's.
        wishlistStore.clearWishlist()

        if (!cartStore.cart) {
            await cartStore.loadCart()
        }

        await Promise.all([cartStore.tryAssignCustomer(customer.id), wishlistStore.loadWishlist()])
    }

    async function login(email: string, password: string, turnstileToken: string) {
        loading.value = true
        clearError()
        try {
            const res = await $api<{ success: boolean; customer: CustomerDTO | null }>("/api/account/login", {
                method: "POST",
                credentials: "include",
                body: {
                    email,
                    password,
                    turnstileToken
                }
            })

            if (!res.customer) {
                error.value = t("auth.signInFailed")
                return null
            }

            await startCustomerSession(res.customer)

            return res.customer
        } catch (e) {
            error.value = apiErrorMessage(e, t("auth.signInFailed"))
            errorCode.value = getApiErrorCode(e)
            return null
        } finally {
            loading.value = false
        }
    }

    async function register(payload: {
        email: string
        password: string
        first_name: string
        last_name: string
        turnstileToken?: string
    }) {
        loading.value = true
        clearError()
        try {
            // The server saves the page's language on the customer, so their emails are in the language they signed up in.
            const res = await $api<{ success: boolean; customer: CustomerDTO | null }>("/api/account/register", {
                method: "POST",
                credentials: "include",
                body: payload
            })

            if (!res.customer) {
                error.value = t(REGISTER_FAILED_MESSAGE)
                return null
            }

            await startCustomerSession(res.customer)

            return res.customer
        } catch (e) {
            error.value = apiErrorMessage(e, t(REGISTER_FAILED_MESSAGE))
            errorCode.value = getApiErrorCode(e)
            return null
        } finally {
            loading.value = false
        }
    }

    async function startSocialLogin(provider: SocialProvider, callbackPath: string) {
        error.value = null

        if (import.meta.server) {return}

        try {
            const normalizedCallbackPath = callbackPath.startsWith("/") ? callbackPath : `/${callbackPath}`

            sessionStorage.setItem(SOCIAL_AUTH_REDIRECT_KEY, normalizedCallbackPath)
            sessionStorage.setItem(SOCIAL_AUTH_PROVIDER_KEY, provider)

            const { location } = await $api<{ location: string }>(`/api/social/${provider}`, {
                method: "POST",
                credentials: "include"
            })

            window.location.href = location
        } catch (e) {
            error.value = apiErrorMessage(e, t("auth.socialStartFailed"))
        }
    }

    return {
        loading,
        error,
        errorCode,
        clearError,
        fetchMe,
        login,
        register,
        startSocialLogin
    }
}
