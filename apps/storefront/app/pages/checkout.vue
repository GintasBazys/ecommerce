<script setup lang="ts">
import type { Address } from "@/types/interfaces"
import type { CartDTO } from "@medusajs/types"
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { CheckoutAccountStepInstance, CheckoutCart, CheckoutStep } from "~/types/checkout"

import CheckoutAccountStep from "~/components/Checkout/CheckoutAccountStep.vue"
import CheckoutAddressStep from "~/components/Checkout/CheckoutAddressStep.vue"
import CheckoutOrderSummary from "~/components/Checkout/CheckoutOrderSummary.vue"
import CheckoutPaymentStep from "~/components/Checkout/CheckoutPaymentStep.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import PageHeader from "~/components/Shared/PageHeader.vue"
import { useAnalytics } from "~/composables/analytics/useAnalytics"
import { useCustomerAuth } from "~/composables/auth/useCustomerAuth"
import { useCheckoutAddresses } from "~/composables/checkout/useCheckoutAddresses"
import { useCheckoutIdentity } from "~/composables/checkout/useCheckoutIdentity"
import { useCheckoutPayment } from "~/composables/checkout/useCheckoutPayment"
import { useCheckoutStoreCredit } from "~/composables/checkout/useCheckoutStoreCredit"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { useRegionRetry } from "~/composables/shared/useRegionRetry"
import { lineItemsParams } from "~/utils/analytics"
import { DEFAULT_CURENCY } from "~/utils/consts"

const { $api } = useNuxtApp()

const { t } = useI18n()
const { apiErrorMessage } = useApiErrorMessage()

definePageMeta({ layout: "checkout" })
useHead({
    title: t("cart.checkout"),
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})

const cartStore = useCartStore()
const customerStore = useCustomerStore()
const regionStore = useRegionStore()

const { cart } = storeToRefs(cartStore)
const { customer, isAuthenticated } = storeToRefs(customerStore)
const { regionCountries, status: regionStatus } = storeToRefs(regionStore)

const auth = useCustomerAuth()
const router = useRouter()
const localePath = useLocalePath()
const { track } = useAnalytics()

const currentStep = shallowRef<CheckoutStep>("account")
const checkoutAccountStep = shallowRef<CheckoutAccountStepInstance | null>(null)
const isBooting = shallowRef<boolean>(true)
const isSubmitting = shallowRef<boolean>(false)
const errorMessage = shallowRef<string | null>(null)
const { isRetrying: isRetryingRegion, retry: retryRegion } = useRegionRetry()

const breadcrumbItems: BreadcrumbItem[] = [{ label: "Cart", to: "/cart" }, { label: "Checkout" }]

const checkoutCart = computed<CheckoutCart | null>(() => cart.value ?? null)
const checkoutEmail = computed<string>(() => checkoutCart.value?.email ?? "")
const currencyCode = computed<string>(() => checkoutCart.value?.currency_code ?? DEFAULT_CURENCY)
const hasAuthenticatedIdentity = computed<boolean>(() => isAuthenticated.value)
const isRegionLoading = computed<boolean>(() => regionStatus.value === "idle" || regionStatus.value === "loading")
const isRegionReady = computed<boolean>(() => regionStatus.value === "ready")
const isRegionError = computed<boolean>(() => regionStatus.value === "error")
const addressCompleted = computed<boolean>(() => {
    const currentCart = checkoutCart.value

    return Boolean(
        currentCart?.billing_address?.address_1 &&
        currentCart.billing_address?.city &&
        currentCart.billing_address?.postal_code &&
        currentCart.billing_address?.country_code &&
        currentCart?.shipping_address?.address_1 &&
        currentCart.shipping_address?.city &&
        currentCart.shipping_address?.postal_code &&
        currentCart.shipping_address?.country_code
    )
})
const cartFingerprint = computed<string>(() => {
    const currentCart = checkoutCart.value

    if (!currentCart?.id) {
        return ""
    }

    const items = Array.isArray(currentCart.items) ? currentCart.items.map((item) => `${item.id}:${item.quantity}`).join("|") : ""
    return `${currentCart.id}|${items}|${currentCart.total ?? ""}|${currentCart.updated_at ?? ""}`
})

const addresses = useCheckoutAddresses({ hasAuthenticatedIdentity })
const identity = useCheckoutIdentity({
    auth,
    cart,
    cartStore,
    checkoutAccountStep,
    checkoutEmail,
    isAuthenticated,
    loadSavedAddresses: addresses.loadSavedAddresses,
    goToAddressStep,
    errorMessage,
    isSubmitting
})
const storeCredit = useCheckoutStoreCredit({ cartStore, checkoutCart, currencyCode, isAuthenticated })
const payment = useCheckoutPayment({
    cartStore,
    cart,
    checkoutCart,
    currentStep,
    addressCompleted,
    cartFingerprint,
    currencyCode,
    errorMessage,
    guestCheckoutEmailCookie: identity.guestCheckoutEmailCookie,
    hasExplicitGuestIdentity: identity.hasExplicitGuestIdentity,
    storeCredit
})

function deriveInitialStep(): CheckoutStep {
    if (!identity.identityCompleted.value) {
        return "account"
    }

    if (!addressCompleted.value) {
        return "address"
    }

    return "payment"
}

async function goToAddressStep(): Promise<void> {
    errorMessage.value = null
    identity.isEditingIdentity.value = false
    currentStep.value = "address"
}

function editAddress(): void {
    if (!payment.isRedirectingToOrder.value) {
        currentStep.value = "address"
    }
}

function returnToAccountOptions(): void {
    currentStep.value = "account"
    identity.returnToAccountOptions()
}

async function submitAddresses(): Promise<void> {
    if (!isRegionReady.value || !addresses.validateAddressForm() || !checkoutCart.value?.id) {
        return
    }

    const billingAddress = addresses.billingAddress
    const shippingAddress = addresses.shippingAddress
    const payload: { cartId: string; billing_address: Address; shipping_address: Address } = {
        cartId: checkoutCart.value.id,
        billing_address: { ...billingAddress, country_code: billingAddress.country_code.toLowerCase() },
        shipping_address: addresses.useSeparateShipping.value
            ? { ...shippingAddress, country_code: shippingAddress.country_code.toLowerCase() }
            : { ...billingAddress, country_code: billingAddress.country_code.toLowerCase() }
    }

    isSubmitting.value = true
    errorMessage.value = null

    try {
        const updatedCart = await $api<{ cart: CartDTO }>("/api/cart/update", { method: "POST", body: payload })
        cart.value = updatedCart.cart
        addresses.syncAddressesFromCart(checkoutCart.value)
        currentStep.value = "payment"
    } catch (error) {
        console.error("Failed to update cart addresses:", error)
        errorMessage.value = apiErrorMessage(error, t("checkout.address.saveFailed"))
    } finally {
        isSubmitting.value = false
    }
}

onMounted(async () => {
    try {
        if (regionStatus.value === "idle") {
            await regionStore.fetchRegion()
        }

        if (!isRegionReady.value) {
            isBooting.value = false
            return
        }

        if (!checkoutCart.value) {
            await cartStore.loadCart()
        }

        if (!checkoutCart.value?.items?.length) {
            await router.push(localePath("/cart"))
            return
        }

        // Signing in links the cart, but goes on when that fails. An order needs it linked.
        if (customer.value) {
            await assignCustomerToCart(cartStore, customer.value.id)
        }

        identity.syncGuestIdentityCookie()
        addresses.syncAddressesFromCart(checkoutCart.value)
        await addresses.loadSavedAddresses()
        currentStep.value = deriveInitialStep()
        await payment.initializeStripe()

        isBooting.value = false
        payment.isCheckoutReady.value = true
        if (checkoutCart.value) {
            track("begin_checkout", lineItemsParams(checkoutCart.value.currency_code || DEFAULT_CURENCY, checkoutCart.value.items, checkoutCart.value.total))
        }

        if (currentStep.value === "payment" && addressCompleted.value) {
            await payment.preparePaymentStep()
        }
    } catch (error) {
        console.error("Checkout boot failed:", error)
        errorMessage.value = apiErrorMessage(error, t("checkout.loadFailed"))
        isBooting.value = false
    }
})

onBeforeRouteLeave(() => payment.cleanup())
onUnmounted(() => payment.cleanup())

watch(
    () => checkoutCart.value,
    (currentCart) => {
        // Later cart changes (a promo code, a new quantity) must not undo what the shopper is typing in the form.
        if (isBooting.value) {
            addresses.syncAddressesFromCart(currentCart)
            currentStep.value = deriveInitialStep()
        }
    },
    { immediate: true }
)

watch(
    () => [checkoutCart.value?.id, addressCompleted.value] as const,
    async ([cartId, hasAddress]) => {
        if (!payment.isCheckoutReady.value || !payment.isCheckoutActive.value) {
            return
        }

        if (!cartId || !hasAddress) {
            payment.clearPaymentState()
            payment.resetShippingOptions()
            return
        }

        await payment.loadShippingOptions()

        if (currentStep.value === "payment") {
            payment.scheduleRefresh()
        }
    }
)

watch(payment.selectedShippingOptionId, payment.scheduleRefresh)
watch(cartFingerprint, payment.scheduleRefresh)
watch(storeCredit.useStoreCredit, payment.scheduleRefresh)
watch(currentStep, async (step) => {
    if (step !== "payment") {
        payment.leavePaymentStep()
        return
    }

    if (!addressCompleted.value || !payment.isCheckoutReady.value || !payment.isCheckoutActive.value) {
        return
    }

    await nextTick()
    await payment.preparePaymentStep()
})
</script>

<template>
    <div class="bg-surface-soft pb-16">
        <div class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <AppBreadcrumbs :items="breadcrumbItems" class="mb-5" />
            <PageHeader :title="$t('cart.checkout')">
                <NuxtLinkLocale to="/cart" class="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-primary underline-offset-2 hover:underline">
                    <span aria-hidden="true">←</span> {{ $t("checkout.backToCart") }}
                </NuxtLinkLocale>
            </PageHeader>

            <section
                v-if="isRegionError"
                class="max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
                aria-labelledby="checkout-region-error-title"
            >
                <h2 id="checkout-region-error-title" class="text-xl font-bold text-ink-primary">{{ $t("errors.region.checkoutTitle") }}</h2>
                <p class="mt-2 text-sm leading-6 text-ink-muted">{{ $t("errors.region.description") }}</p>
                <BaseButton variant="accent" class="mt-5 px-6" :disabled="isRetryingRegion" @click="retryRegion">
                    {{ isRetryingRegion ? $t("errors.region.tryingAgain") : $t("common.tryAgain") }}
                </BaseButton>
                <p v-if="isRetryingRegion" class="sr-only" role="status">{{ $t("errors.region.retrying") }}</p>
            </section>

            <div
                v-else-if="isRegionLoading || isBooting"
                class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_24rem]"
                role="status"
            >
                <span class="sr-only">{{ isRegionLoading ? $t("errors.region.loadingPricing") : $t("checkout.preparing") }}</span>
                <div class="grid gap-4" aria-hidden="true">
                    <div class="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white"></div>
                    <div class="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white"></div>
                    <div class="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white"></div>
                </div>
                <div class="hidden h-80 animate-pulse rounded-2xl border border-slate-200 bg-white lg:block" aria-hidden="true"></div>
            </div>

            <div v-else class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_24rem]">
                <div class="grid min-w-0 gap-4">
                    <CheckoutOrderSummary v-if="checkoutCart" :cart="checkoutCart" :disabled="isSubmitting" collapsible class="lg:hidden" />

                    <AlertMessage v-if="errorMessage">{{ errorMessage }}</AlertMessage>

                    <CheckoutAccountStep
                        ref="checkoutAccountStep"
                        v-model:auth-tab="identity.authTab.value"
                        v-model:login-email="identity.loginEmail.value"
                        v-model:login-password="identity.loginPassword.value"
                        v-model:reg-first-name="identity.regFirstName.value"
                        v-model:reg-last-name="identity.regLastName.value"
                        v-model:reg-email="identity.regEmail.value"
                        v-model:reg-password="identity.regPassword.value"
                        v-model:guest-email="identity.guestEmail.value"
                        :identity-completed="identity.shouldShowIdentityReady.value"
                        :is-guest-identity="identity.isGuestIdentity.value"
                        :checkout-identity="customer?.email || checkoutEmail"
                        :login-errors="identity.loginErrors"
                        :register-errors="identity.registerErrors"
                        :guest-errors="identity.guestErrors"
                        :is-submitting="isSubmitting"
                        :is-auth-loading="auth.loading.value"
                        @submit-login="identity.handleCheckoutLogin"
                        @submit-register="identity.submitRegister"
                        @submit-guest="identity.submitGuest"
                        @social-login="identity.handleCheckoutSocialLogin"
                        @change-identity="returnToAccountOptions"
                    />

                    <CheckoutAddressStep
                        v-model:use-separate-shipping="addresses.useSeparateShipping.value"
                        :current-step="currentStep"
                        :identity-completed="identity.shouldShowIdentityReady.value"
                        :address-completed="addressCompleted"
                        :billing-address="addresses.billingAddress"
                        :shipping-address="addresses.shippingAddress"
                        :billing-errors="addresses.billingErrors"
                        :shipping-errors="addresses.shippingErrors"
                        :countries="regionCountries"
                        :saved-addresses="addresses.savedAddresses.value"
                        :is-saved-addresses-loading="addresses.isSavedAddressesLoading.value"
                        :saved-addresses-error="addresses.savedAddressesError.value"
                        :selected-billing-saved-address-id="addresses.selectedBillingSavedAddressId.value"
                        :selected-shipping-saved-address-id="addresses.selectedShippingSavedAddressId.value"
                        :is-submitting="isSubmitting"
                        :is-preparing="isSubmitting && currentStep === 'account'"
                        @update:selected-billing-saved-address-id="addresses.updateSelectedBillingSavedAddress"
                        @update:selected-shipping-saved-address-id="addresses.updateSelectedShippingSavedAddress"
                        @update:billing-field="addresses.updateBillingAddressField"
                        @update:shipping-field="addresses.updateShippingAddressField"
                        @edit="editAddress"
                        @submit="submitAddresses"
                    />

                    <CheckoutPaymentStep
                        v-model:selected-shipping-option-id="payment.selectedShippingOptionId.value"
                        v-model:use-store-credit="storeCredit.useStoreCredit.value"
                        :current-step="currentStep"
                        :address-completed="addressCompleted && identity.shouldShowIdentityReady.value"
                        :is-shipping-loading="payment.isShippingLoading.value"
                        :shipping-options="payment.shippingOptions.value"
                        :email-delivery-label="payment.emailDeliveryLabel.value"
                        :is-email-delivery-missing="payment.isEmailDeliveryMissing.value"
                        :client-secret-value="payment.clientSecretValue.value"
                        :is-payment-required="payment.isPaymentRequired.value"
                        :store-credit-label="storeCredit.balanceLabel.value"
                        :is-payment-initializing="payment.isPaymentInitializing.value"
                        :is-loading="payment.isLoading.value"
                        :is-redirecting-to-order="payment.isRedirectingToOrder.value"
                        :get-shipping-option-label="payment.getShippingOptionLabel"
                        @submit="payment.handleSubmit"
                    />
                </div>

                <aside class="hidden lg:block">
                    <CheckoutOrderSummary v-if="checkoutCart" :cart="checkoutCart" :disabled="isSubmitting" />
                </aside>
            </div>
        </div>
    </div>
</template>
