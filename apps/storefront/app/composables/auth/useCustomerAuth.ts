import type { CustomerDTO } from "@medusajs/types"

import { type ApiErrorCode, getApiErrorCode, getApiErrorMessage } from "~~/shared/api-errors"

type SocialProvider = "google" | "facebook"
export const SOCIAL_AUTH_REDIRECT_KEY = "social-auth:redirect-path"
export const SOCIAL_AUTH_PROVIDER_KEY = "social-auth:provider"

export const LOGIN_FAILED_MESSAGE = "We couldn't sign you in. Please try again."
export const REGISTER_FAILED_MESSAGE = "We couldn't create your account. Please try again."
const SOCIAL_LOGIN_FAILED_MESSAGE = "We couldn't start social sign-in. Please try again."

export function useCustomerAuth() {
    const customerStore = useCustomerStore()
    const cartStore = useCartStore()
    const wishlistStore = useWishlistStore()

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
            error.value = getApiErrorMessage(e, "We couldn't load your account. Please refresh the page.")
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
                error.value = LOGIN_FAILED_MESSAGE
                return null
            }

            customerStore.setCustomer(res.customer)

            if (opts?.loadCart) {
                await cartStore.loadCart()
            }

            await wishlistStore.loadWishlist()

            return res.customer
        } catch (e) {
            error.value = getApiErrorMessage(e, LOGIN_FAILED_MESSAGE)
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
            const res = await $fetch<{ success: boolean; customer: CustomerDTO | null }>("/api/account/register", {
                method: "POST",
                credentials: "include",
                body: payload
            })

            if (!res.customer) {
                error.value = REGISTER_FAILED_MESSAGE
                return null
            }

            customerStore.setCustomer(res.customer)

            if (opts?.loadCart) {
                await cartStore.loadCart()
            }

            await wishlistStore.loadWishlist()

            return res.customer
        } catch (e) {
            error.value = getApiErrorMessage(e, REGISTER_FAILED_MESSAGE)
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
                error.value = SOCIAL_LOGIN_FAILED_MESSAGE
            }
        } catch (e) {
            error.value = getApiErrorMessage(e, SOCIAL_LOGIN_FAILED_MESSAGE)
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
