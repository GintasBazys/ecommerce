<script setup lang="ts">
const LazyCartDrawer = defineAsyncComponent(() => import("@/components/Cart/CartDrawer.vue"))
const { cart, openCartDrawer } = storeToRefs(useCartStore())
const route = useRoute()
const { currentLocale } = storeToRefs(useLocaleStore())
// The homepage shows the same promises in its own strip near the top.
const showPolicies = computed<boolean>(() => !route.meta.hidePolicies)
</script>

<template>
    <main>
        <div>
            <slot />
        </div>
        <NuxtIsland v-if="showPolicies" name="PoliciesBlock" :props="{ locale: currentLocale }" />
        <LazyCartDrawer v-if="cart && openCartDrawer" />
    </main>
</template>
