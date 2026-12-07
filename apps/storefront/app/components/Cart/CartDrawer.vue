<script setup lang="ts">
import CartLineItem from "~/components/Cart/CartLineItem.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import { usePostHog } from "~/composables/analytics/usePostHog"
import { useCartLineEditing } from "~/composables/cart/useCartLineEditing"
import { useFocusTrap } from "~/composables/shared/useFocusTrap"
import { ALL_PRODUCTS_URL_HANDLE, DEFAULT_CURENCY } from "~/utils/consts"
import { formatPrice } from "~/utils/formatPrice"

const cartStore = useCartStore()
const { openCartDrawer, recoveryMessage } = storeToRefs(cartStore)
const { clearRecoveryMessage } = cartStore
const lines = useCartLineEditing()
const { cart, actionError, hasPendingChanges } = lines
const posthog = usePostHog()

const isHydrated = ref<boolean>(false)
const drawerRef = useTemplateRef<HTMLElement>("drawerRef")
const titleId = useId()

const router = useRouter()
const unregisterAfterEach = router.afterEach(() => {
    openCartDrawer.value = false
})

useFocusTrap(drawerRef, openCartDrawer, { onEscape: closeDrawer })

function lockBodyScroll(locked: boolean): void {
    document.body.style.overflow = locked ? "hidden" : ""
    document.body.style.touchAction = locked ? "none" : ""
}

onMounted(() => {
    isHydrated.value = true
    if (openCartDrawer.value) {
        lockBodyScroll(true)
    }
})

onBeforeUnmount(() => {
    unregisterAfterEach()
    lockBodyScroll(false)
})

watch(openCartDrawer, (opened) => {
    if (import.meta.client) {
        lockBodyScroll(opened)
    }
})

const items = computed(() => cart.value?.items ?? [])
const currencyCode = computed<string>(() => cart.value?.currency_code ?? DEFAULT_CURENCY)
const itemCount = computed<number>(() => items.value.reduce((total, item) => total + lines.getQuantity(item), 0))
const displaySubtotal = computed<string>(() => formatPrice(Number(cart.value?.subtotal || 0), currencyCode.value))
const displayTax = computed<string>(() => formatPrice(Number(cart.value?.tax_total || 0), currencyCode.value))

async function removeItem(itemId: string): Promise<void> {
    const item = items.value.find((line) => line.id === itemId)

    if (await lines.removeItem(itemId)) {
        posthog?.capture("cart_item_removed", {
            product_id: item?.product_id,
            product_name: item?.product_title,
            variant_id: item?.variant_id,
            variant_name: item?.variant_title,
            quantity: item?.quantity
        })
    }
}

function closeDrawer(): void {
    openCartDrawer.value = false
}
</script>

<template>
    <Teleport to="body">
        <div v-if="isHydrated">
            <div v-if="openCartDrawer" class="fixed inset-0 z-80 bg-slate-950/55" @click="closeDrawer"></div>

            <aside
                ref="drawerRef"
                class="fixed top-0 right-0 bottom-0 z-85 w-full max-w-md overflow-hidden bg-slate-50 shadow-2xl transition-[transform,visibility] duration-300 motion-reduce:transition-none"
                :class="openCartDrawer ? 'translate-x-0' : 'invisible translate-x-full'"
                :aria-labelledby="titleId"
                :aria-hidden="openCartDrawer ? undefined : 'true'"
                role="dialog"
                aria-modal="true"
                tabindex="-1"
            >
                <div class="flex h-full min-h-0 flex-col">
                    <header class="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
                        <h2 :id="titleId" class="text-lg font-bold text-slate-950">
                            Cart <span v-if="itemCount" class="font-normal text-slate-500">({{ itemCount }})</span>
                        </h2>
                        <button
                            data-autofocus
                            type="button"
                            class="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden"
                            aria-label="Close cart"
                            @click="closeDrawer"
                        >
                            <svg viewBox="0 0 20 20" fill="currentColor" class="h-5 w-5" aria-hidden="true">
                                <path
                                    d="M5.22 5.22a.75.75 0 0 1 1.06 0L10 8.94l3.72-3.72a.75.75 0 1 1 1.06 1.06L11.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06L10 11.06l-3.72 3.72a.75.75 0 1 1-1.06-1.06L8.94 10 5.22 6.28a.75.75 0 0 1 0-1.06Z"
                                />
                            </svg>
                        </button>
                    </header>

                    <div class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-4 sm:p-5">
                        <div class="mb-4 grid gap-3 empty:hidden">
                            <AlertMessage v-if="recoveryMessage" tone="warning" dismissible dismiss-label="Dismiss cart message" @dismiss="clearRecoveryMessage">
                                {{ recoveryMessage }}
                            </AlertMessage>
                            <AlertMessage v-if="actionError" dismissible @dismiss="lines.clearActionError">{{ actionError }}</AlertMessage>
                        </div>

                        <ul v-if="items.length" class="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white p-4">
                            <CartLineItem
                                v-for="item in items"
                                :key="item.id"
                                compact
                                :item="item"
                                :quantity="lines.getQuantity(item)"
                                :amount-with-tax="lines.getAmountWithTax(item)"
                                :amount-without-tax="lines.getAmountWithoutTax(item)"
                                :currency-code="currencyCode"
                                :saving="lines.isItemSaving(item.id)"
                                @update:quantity="lines.setQuantity(item, $event)"
                                @remove="removeItem(item.id)"
                            />
                        </ul>

                        <section v-else class="rounded-2xl border border-slate-200 bg-white p-6 text-center">
                            <h3 class="text-base font-bold text-slate-950">Your cart is empty</h3>
                            <p class="mt-1 text-sm text-slate-600">Products you add to your cart will appear here.</p>
                            <NuxtLink :to="ALL_PRODUCTS_URL_HANDLE" class="ui-btn-accent mt-4 px-6">Browse products</NuxtLink>
                        </section>
                    </div>

                    <footer v-if="items.length" class="shrink-0 border-t border-slate-200 bg-white p-4 sm:px-5">
                        <dl class="grid gap-1.5 text-sm" aria-live="polite" aria-atomic="true">
                            <div class="flex items-center justify-between gap-2">
                                <dt class="text-slate-600">Subtotal</dt>
                                <dd class="font-bold text-slate-950" :class="hasPendingChanges ? 'opacity-50' : ''">{{ displaySubtotal }}</dd>
                            </div>
                            <div class="flex items-center justify-between gap-2">
                                <dt class="text-slate-600">Tax</dt>
                                <dd class="font-semibold text-slate-950" :class="hasPendingChanges ? 'opacity-50' : ''">{{ displayTax }}</dd>
                            </div>
                        </dl>
                        <p class="mt-1.5 text-xs text-slate-500">Shipping is calculated at checkout.</p>

                        <div class="mt-4 grid gap-2">
                            <NuxtLink v-if="!hasPendingChanges" to="/checkout" class="ui-btn-accent h-12 w-full text-base">Checkout</NuxtLink>
                            <button v-else type="button" class="ui-btn-accent h-12 w-full text-base" disabled>Saving cart...</button>
                            <NuxtLink to="/cart" class="ui-btn-secondary w-full">View cart</NuxtLink>
                        </div>
                    </footer>
                </div>
            </aside>
        </div>
    </Teleport>
</template>
