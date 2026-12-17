<script setup lang="ts">
import CartLineItem from "~/components/Cart/CartLineItem.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseModal from "~/components/Shared/BaseModal.vue"
import { useCartLineEditing } from "~/composables/cart/useCartLineEditing"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"
import { formatPrice } from "~/utils/formatPrice"

const cartStore = useCartStore()
const { openCartDrawer, recoveryMessage } = storeToRefs(cartStore)
const { clearRecoveryMessage } = cartStore
const lines = useCartLineEditing()
const { cart, items, currencyCode, itemCount, actionError, hasPendingChanges } = lines

const titleId = useId()

const router = useRouter()
const unregisterAfterEach = router.afterEach(() => {
    openCartDrawer.value = false
})

onBeforeUnmount(unregisterAfterEach)

// Amounts include tax, like the line prices above them, so the subtotal matches what the lines add up to.
const displaySubtotal = computed<string>(() => formatPrice(Number(cart.value?.item_total || 0), currencyCode.value))
const displayTax = computed<string>(() => formatPrice(Number(cart.value?.item_tax_total || 0), currencyCode.value))

function closeDrawer(): void {
    openCartDrawer.value = false
}
</script>

<template>
    <!-- The layout mounts the drawer only while it is open. -->
    <BaseModal v-model="openCartDrawer" mobile-mode="drawer" :title-id="titleId" :show-close-button="false">
        <div class="flex h-full min-h-0 flex-col bg-surface-soft">
            <header class="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
                <h2 :id="titleId" class="text-lg font-bold text-ink-primary">
                    {{ $t("nav.cart") }} <span v-if="itemCount" class="font-normal text-ink-subtle">({{ itemCount }})</span>
                </h2>
                <button
                    data-autofocus
                    type="button"
                    class="inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-secondary transition hover:bg-slate-100 hover:text-ink-primary focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                    :aria-label="$t('cart.close')"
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
                    <AlertMessage v-if="recoveryMessage" tone="warning" dismissible :dismiss-label="$t('cart.dismissMessage')" @dismiss="clearRecoveryMessage">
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
                        :currency-code="currencyCode"
                        :saving="lines.isItemSaving(item.id)"
                        @update:quantity="lines.setQuantity(item, $event)"
                        @remove="lines.removeItem(item.id)"
                    />
                </ul>

                <section v-else class="rounded-2xl border border-slate-200 bg-white p-6 text-center">
                    <h3 class="text-base font-bold text-ink-primary">{{ $t("cart.emptyTitle") }}</h3>
                    <p class="mt-1 text-sm text-ink-muted">{{ $t("cart.emptyText") }}</p>
                    <NuxtLinkLocale :to="ALL_PRODUCTS_URL_HANDLE" class="ui-btn-accent mt-4 px-6">{{ $t("search.browse") }}</NuxtLinkLocale>
                </section>
            </div>

            <footer v-if="items.length" class="shrink-0 border-t border-slate-200 bg-white p-4 sm:px-5">
                <div aria-live="polite" aria-atomic="true" :class="hasPendingChanges ? 'opacity-50' : ''">
                    <dl class="flex items-center justify-between gap-2 text-sm">
                        <dt class="text-ink-muted">{{ $t("cart.subtotal") }}</dt>
                        <dd class="text-base font-bold text-ink-primary">{{ displaySubtotal }}</dd>
                    </dl>
                    <p class="mt-1 text-xs text-ink-subtle">{{ $t("cart.taxNote", { tax: displayTax }) }}</p>
                </div>

                <div class="mt-4 grid gap-2">
                    <NuxtLinkLocale v-if="!hasPendingChanges" to="/checkout" class="ui-btn-accent h-12 w-full text-base">{{ $t("cart.checkout") }}</NuxtLinkLocale>
                    <BaseButton v-else variant="accent" class="h-12 w-full text-base" disabled>{{ $t("cart.saving") }}</BaseButton>
                    <NuxtLinkLocale to="/cart" class="ui-btn-secondary w-full">{{ $t("cart.view") }}</NuxtLinkLocale>
                </div>
            </footer>
        </div>
    </BaseModal>
</template>
