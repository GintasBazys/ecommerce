<script setup lang="ts">
import type { Address } from "@/types/interfaces"
import type { CartDTO, CartLineItemDTO } from "@medusajs/types"
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { CheckoutAccountStepInstance, CheckoutCart, CheckoutStep, PricedCartLineItem } from "~/types/checkout"

import CheckoutAccountStep from "~/components/Checkout/CheckoutAccountStep.vue"
import CheckoutAddressStep from "~/components/Checkout/CheckoutAddressStep.vue"
import CheckoutOrderSummary from "~/components/Checkout/CheckoutOrderSummary.vue"
import CheckoutPaymentStep from "~/components/Checkout/CheckoutPaymentStep.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import PageHeader from "~/components/Shared/PageHeader.vue"
import { usePostHog } from "~/composables/analytics/usePostHog"
import { useCustomerAuth } from "~/composables/auth/useCustomerAuth"
import { useCheckoutAddresses } from "~/composables/checkout/useCheckoutAddresses"
import { useCheckoutIdentity } from "~/composables/checkout/useCheckoutIdentity"
import { useCheckoutPayment } from "~/composables/checkout/useCheckoutPayment"
import { DEFAULT_CURENCY } from "~/utils/consts"
import { ERROR_MESSAGES } from "~/utils/errorMessages"

definePageMeta({ layout: "checkout" })
useHead({
    title: "Checkout | Medusa Commerce",
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})

const cartStore = useCartStore()
const customerStore = useCustomerStore()
const regionStore = useRegionStore()

const { cart } = storeToRefs(cartStore)
const { customer, isAuthenticated } = storeToRefs(customerStore)
const { regionCountries, status: regionStatus } = storeToRefs(regionStore)
const regionMessages = ERROR_MESSAGES.region

const auth = useCustomerAuth()
const router = useRouter()
const posthog = usePostHog()

const currentStep = shallowRef<CheckoutStep>("account")
const checkoutAccountStep = shallowRef<CheckoutAccountStepInstance | null>(null)
const isBooting = shallowRef<boolean>(true)
const isSubmitting = shallowRef<boolean>(false)
const errorMessage = shallowRef<string | null>(null)
const isOrderSummaryOpen = shallowRef<boolean>(false)
const isRetryingRegion = shallowRef<boolean>(false)

const breadcrumbItems: BreadcrumbItem[] = [{ label: "Cart", to: "/cart" }, { label: "Checkout" }]

const checkoutCart = computed<CheckoutCart | null>(() => cart.value ?? null)
const checkoutEmail = computed<string>(() => checkoutCart.value?.email ?? "")
const currencyCode = computed<string>(() => checkoutCart.value?.currency_code ?? DEFAULT_CURENCY)
const lineItems = computed<CartLineItemDTO[]>(() => checkoutCart.value?.items ?? [])
const itemCount = computed<number>(() => lineItems.value.reduce((sum, item) => sum + Number(item.quantity), 0))
const summaryProps = computed(() => ({
    itemCount: itemCount.value,
    currencyCode: currencyCode.value,
    subtotal: Number(checkoutCart.value?.subtotal || 0),
    discountTotal: Number(checkoutCart.value?.discount_total || 0),
    shippingTotal: Number(checkoutCart.value?.shipping_total || 0),
    hasShippingMethod: Boolean(checkoutCart.value?.shipping_methods?.length),
    taxTotal: Number(checkoutCart.value?.tax_total || 0),
    total: Number(checkoutCart.value?.total || 0),
    lineItems: lineItems.value,
    getAmountWithTax,
    getAmountWithoutTax
}))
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
    hasExplicitGuestIdentity: identity.hasExplicitGuestIdentity
})

function getAmountWithTax(item: CartLineItemDTO): number {
    const pricedItem = item as PricedCartLineItem
    return Number(pricedItem.total ?? pricedItem.unit_price ?? 0)
}

function getAmountWithoutTax(item: CartLineItemDTO): number {
    const pricedItem = item as PricedCartLineItem

    if (pricedItem.subtotal != null) {
        return Number(pricedItem.subtotal)
    }

    return getAmountWithTax(item) - Number(pricedItem.tax_total ?? 0)
}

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
        const updatedCart = await $fetch<{ cart: CartDTO }>("/api/cart/update", { method: "POST", body: payload })
        cart.value = updatedCart.cart
        currentStep.value = "payment"
    } catch (error) {
        console.error("Failed to update cart addresses:", error)
        errorMessage.value = "Could not save address details"
    } finally {
        isSubmitting.value = false
    }
}

// Same recovery as the site-wide region notice: once regional data loads again, the page reloads so the
// checkout boots with prices and delivery countries.
async function retryRegion(): Promise<void> {
    if (isRetryingRegion.value) {
        return
    }

    isRetryingRegion.value = true
    const result = await regionStore.fetchRegion()

    if (result.success) {
        reloadNuxtApp({ path: "/checkout", force: true })
        return
    }

    isRetryingRegion.value = false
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
            await router.push("/cart")
            return
        }

        identity.syncGuestIdentityCookie()
        addresses.syncAddressesFromCart(checkoutCart.value)
        await addresses.loadSavedAddresses()
        currentStep.value = deriveInitialStep()
        await payment.initializeStripe()

        isBooting.value = false
        payment.isCheckoutReady.value = true
        posthog?.capture("checkout_started", {
            cart_id: checkoutCart.value?.id,
            item_count: checkoutCart.value?.items?.length,
            cart_total: checkoutCart.value?.total
        })

        if (currentStep.value === "payment" && addressCompleted.value) {
            await payment.loadShippingOptions()
            await nextTick()
            await payment.refreshCheckout()
        }
    } catch (error) {
        console.error("Checkout boot failed:", error)
        errorMessage.value = "Could not prepare checkout"
        isBooting.value = false
    }
})

onBeforeRouteLeave(() => payment.cleanup())
onUnmounted(() => payment.cleanup())

watch(
    () => checkoutCart.value,
    (currentCart) => {
        addresses.syncAddressesFromCart(currentCart)

        if (isBooting.value) {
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
            payment.shippingOptions.value = []
            payment.selectedShippingOptionId.value = null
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
watch(currentStep, async (step) => {
    if (step !== "payment" || !addressCompleted.value || !payment.isCheckoutReady.value || !payment.isCheckoutActive.value) {
        return
    }

    await nextTick()

    if (!payment.shippingOptions.value.length) {
        await payment.loadShippingOptions()
    }

    await payment.refreshCheckout()
})
</script>

<template>
    <main class="bg-slate-50 pb-16">
        <div class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <AppBreadcrumbs :items="breadcrumbItems" class="mb-5" />
            <PageHeader title="Checkout">
                <NuxtLink to="/cart" class="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-950 underline-offset-2 hover:underline">
                    <span aria-hidden="true">←</span> Back to cart
                </NuxtLink>
            </PageHeader>

            <section
                v-if="isRegionError"
                class="max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
                aria-labelledby="checkout-region-error-title"
            >
                <h2 id="checkout-region-error-title" class="text-xl font-bold text-slate-950">{{ regionMessages.checkoutTitle }}</h2>
                <p class="mt-2 text-sm leading-6 text-slate-600">{{ regionMessages.description }}</p>
                <button type="button" class="ui-btn-accent mt-5 px-6" :disabled="isRetryingRegion" @click="retryRegion">
                    {{ isRetryingRegion ? "Trying again..." : "Try again" }}
                </button>
                <p v-if="isRetryingRegion" class="sr-only" role="status">{{ regionMessages.retrying }}</p>
            </section>

            <div
                v-else-if="isRegionLoading || isBooting"
                class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_24rem]"
                role="status"
            >
                <span class="sr-only">{{ isRegionLoading ? regionMessages.loadingPricing : "Preparing your checkout..." }}</span>
                <div class="grid gap-4" aria-hidden="true">
                    <div class="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white"></div>
                    <div class="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white"></div>
                    <div class="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white"></div>
                </div>
                <div class="hidden h-80 animate-pulse rounded-2xl border border-slate-200 bg-white lg:block" aria-hidden="true"></div>
            </div>

            <div v-else class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_24rem]">
                <div class="grid min-w-0 gap-4">
                    <CheckoutOrderSummary v-model:open="isOrderSummaryOpen" collapsible class="lg:hidden" v-bind="summaryProps" />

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
                        :current-step="currentStep"
                        :identity-completed="identity.shouldShowIdentityReady.value"
                        :address-completed="addressCompleted"
                        :use-separate-shipping="addresses.useSeparateShipping.value"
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
                        :is-region-ready="isRegionReady"
                        :is-region-loading="isRegionLoading"
                        :region-error-message="regionMessages.description"
                        :is-preparing="isSubmitting && currentStep === 'account'"
                        @update:use-separate-shipping="addresses.useSeparateShipping.value = $event"
                        @update:selected-billing-saved-address-id="addresses.updateSelectedBillingSavedAddress"
                        @update:selected-shipping-saved-address-id="addresses.updateSelectedShippingSavedAddress"
                        @update:billing-field="addresses.updateBillingAddressField"
                        @update:shipping-field="addresses.updateShippingAddressField"
                        @edit="editAddress"
                        @submit="submitAddresses"
                    />

                    <CheckoutPaymentStep
                        :current-step="currentStep"
                        :address-completed="addressCompleted && identity.shouldShowIdentityReady.value"
                        :is-shipping-loading="payment.isShippingLoading.value"
                        :shipping-options="payment.shippingOptions.value"
                        :selected-shipping-option-id="payment.selectedShippingOptionId.value"
                        :client-secret-value="payment.clientSecretValue.value"
                        :is-payment-initializing="payment.isPaymentInitializing.value"
                        :is-loading="payment.isLoading.value"
                        :is-redirecting-to-order="payment.isRedirectingToOrder.value"
                        :get-shipping-option-label="payment.getShippingOptionLabel"
                        @update:selected-shipping-option-id="payment.selectedShippingOptionId.value = $event"
                        @submit="payment.handleSubmit"
                    />
                </div>

                <aside class="hidden lg:block">
                    <CheckoutOrderSummary v-bind="summaryProps" />
                </aside>
            </div>
        </div>
    </main>
</template>
