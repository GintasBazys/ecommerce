import type { CustomerDTO } from "@medusajs/types"

import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { useMedusaLocale } from "~/composables/shared/useMedusaLocale"
import { type ApiErrorCode, getApiErrorCode } from "~~/shared/api-errors"

type SocialProvider = "google" | "facebook"
export const SOCIAL_AUTH_REDIRECT_KEY = "social-auth:redirect-path"
export const SOCIAL_AUTH_PROVIDER_KEY = "social-auth:provider"

// Message keys (i18n/locales) for failures the server does not describe.
export const REGISTER_FAILED_MESSAGE = "auth.registerFailed"

export function useCustomerAuth() {
    const customerStore = useCustomerStore()
    const cartStore = useCartStore()
    const wishlistStore = useWishlistStore()
    const { t } = useNuxtApp().$i18n
    const { apiErrorMessage } = useApiErrorMessage()
    const locale = useMedusaLocale()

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
            const res = await $fetch<{ success: boolean; customer: CustomerDTO | null }>("/api/account/me", {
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

    async function login(email: string, password: string, opts?: { loadCart?: boolean; turnstileToken?: string }) {
        loading.value = true
        clearError()
        try {
            const res = await $fetch<{ success: boolean; customer: CustomerDTO | null }>("/api/account/login", {
                method: "POST",
                credentials: "include",
                body: {
                    email,
                    password,
                    turnstileToken: opts?.turnstileToken
                }
            })

            if (!res.customer) {
                error.value = t("auth.signInFailed")
                return null
            }

            customerStore.setCustomer(res.customer)

            if (opts?.loadCart) {
                await cartStore.loadCart()
            }

            await wishlistStore.loadWishlist()

            return res.customer
        } catch (e) {
            error.value = apiErrorMessage(e, t("auth.signInFailed"))
            errorCode.value = getApiErrorCode(e)
            return null
        } finally {
            loading.value = false
        }
    }

    async function register(
        payload: {
            email: string
            password: string
            first_name: string
            last_name: string
            turnstileToken?: string
        },
        opts?: { loadCart?: boolean }
    ) {
        loading.value = true
        clearError()
        try {
            // The locale is saved on the customer, so their emails are in the language they signed up in.
            const res = await $fetch<{ success: boolean; customer: CustomerDTO | null }>("/api/account/register", {
                method: "POST",
                credentials: "include",
                query: { locale },
                body: payload
            })

            if (!res.customer) {
                error.value = t(REGISTER_FAILED_MESSAGE)
                return null
            }

            customerStore.setCustomer(res.customer)

            if (opts?.loadCart) {
                await cartStore.loadCart()
            }

            await wishlistStore.loadWishlist()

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

            const res = await $fetch<{ success: boolean; location: string | null }>(`/api/social/${provider}`, {
                method: "POST",
                credentials: "include"
            })

            if (res.location) {
                window.location.href = res.location
            } else {
                error.value = t("auth.socialStartFailed")
            }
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
