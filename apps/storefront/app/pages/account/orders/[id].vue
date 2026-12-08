<script setup lang="ts">
import OrderInvoice from "@/components/Orders/OrderInvoice.vue"
import { useAccountOrder } from "~/composables/account/useAccountOrder"

definePageMeta({
    layout: "account",
    middleware: ["auth"]
})

// The layout reads the same request for the "Order #N" title.
const { data: order, pending, error } = await useAccountOrder()
</script>

<template>
    <OrderInvoice :order="order" :pending="pending" :failed="Boolean(error)" />
</template>
