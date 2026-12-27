<script setup lang="ts">
import { loadStripe } from "@stripe/stripe-js/pure"

import AuthPage from "~/components/Auth/AuthPage.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { useOrderCompletion } from "~/composables/checkout/useOrderCompletion"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { retrievePaymentOutcome, STRIPE_SECRET_QUERY_KEY } from "~/utils/stripePayment"

// Where Stripe sends shoppers back after a payment method that opens another site, such as a bank's (the return_url in
// useCheckoutPayment). It asks Stripe how the payment went, and for a paid one places the order.
//
// - failed: not paid; checkout still has the cart.
// - processing: the bank has not confirmed yet. Stripe's webhook places the order when it does.
// - received: paid, but this browser cannot open the order: it has no cart cookie (a banking app can return to another
//   browser) or a new cart since. The webhook places the order and the confirmation email follows.
// - unconfirmed: paid, but placing the order or asking Stripe failed, so it can be tried again.
type ReturnState = "confirming" | "failed" | "processing" | "received" | "unconfirmed"

const { t } = useI18n()

// Loading a cart that Stripe's webhook has already made an order of would replace the cart cookie, which is what
// shows that the order is this shopper's.
definePageMeta({ layout: "checkout", skipCartLoad: true })
useHead({
    title: t("checkout.return.metaTitle"),
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})

const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const config = useRuntimeConfig()
const cartStore = useCartStore()
const cartIdCookie = useCookie<string | null>("cart_id")
const { placeOrder, openConfirmation } = useOrderCompletion()
const { apiErrorMessage } = useApiErrorMessage()

const state = shallowRef<ReturnState>("confirming")
const errorMessage = shallowRef<string | null>(null)
const title = computed<string>(() => t(`checkout.return.${state.value}.title`))
const text = computed<string>(() => errorMessage.value ?? t(`checkout.return.${state.value}.text`))

function queryValue(key: string): string {
    const value = route.query[key]
    return typeof value === "string" ? value : ""
}

async function confirm(): Promise<void> {
    const clientSecret = queryValue(STRIPE_SECRET_QUERY_KEY)

    if (!clientSecret) {
        await router.replace(localePath("/checkout"))
        return
    }

    state.value = "confirming"
    errorMessage.value = null

    try {
        const outcome = await retrievePaymentOutcome(await loadStripe(config.public.stripePublicKey), clientSecret)

        if (outcome === "paid") {
            await finishOrder()
        } else if (outcome === "unpaid") {
            state.value = "failed"
            await cartStore.loadCart()
        } else {
            state.value = outcome ?? "unconfirmed"
        }
    } catch (error: unknown) {
        console.error("Could not confirm the payment:", error)
        state.value = "unconfirmed"
    }
}

async function finishOrder(): Promise<void> {
    const cartId = queryValue("cart")

    if (!cartId || cartIdCookie.value !== cartId) {
        state.value = "received"
        // Not the paid cart, so it is safe to load for the header.
        await cartStore.loadCart()
        return
    }

    let orderId: string

    try {
        orderId = await placeOrder(cartId)
    } catch (error: unknown) {
        console.error("Could not place the paid order:", error)
        state.value = "unconfirmed"
        errorMessage.value = apiErrorMessage(error, t("checkout.return.unconfirmed.text"))
        return
    }

    await openConfirmation(orderId)
}

onMounted(confirm)
</script>

<template>
    <AuthPage :title="title">
        <div role="status">
            <div v-if="state === 'confirming'" class="mb-3 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                <div class="h-full w-3/5 animate-pulse rounded-full bg-accent-500 motion-reduce:animate-none"></div>
            </div>
            <p class="text-sm text-ink-secondary">{{ text }}</p>
        </div>

        <div v-if="state !== 'confirming'" class="mt-5 grid gap-3">
            <NuxtLinkLocale v-if="state === 'failed'" to="/checkout" class="ui-btn-primary min-h-12 w-full">
                {{ $t("checkout.return.backToCheckout") }}
            </NuxtLinkLocale>
            <BaseButton v-else-if="state !== 'received'" type="button" variant="primary" class="min-h-12 w-full" @click="confirm">
                {{ state === "processing" ? $t("checkout.return.checkAgain") : $t("common.tryAgain") }}
            </BaseButton>
            <!-- Medusa refunds a payment whose order it could not place, and checkout then asks for a new one. -->
            <NuxtLinkLocale v-if="state === 'unconfirmed'" to="/checkout" class="ui-btn-secondary min-h-12 w-full">
                {{ $t("checkout.return.backToCheckout") }}
            </NuxtLinkLocale>
            <NuxtLinkLocale v-if="state !== 'failed'" to="/contact" class="ui-btn-secondary min-h-12 w-full">
                {{ $t("checkout.return.contact") }}
            </NuxtLinkLocale>
        </div>
    </AuthPage>
</template>
