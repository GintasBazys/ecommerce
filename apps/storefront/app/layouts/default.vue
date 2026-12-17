<script setup lang="ts">
import LocaleIsland from "~/components/Shared/LocaleIsland.vue"

const LazyCartDrawer = defineAsyncComponent(() => import("@/components/Cart/CartDrawer.vue"))
const { cart, openCartDrawer } = storeToRefs(useCartStore())
const route = useRoute()
// The homepage shows the same promises in its own strip near the top.
const showPolicies = computed<boolean>(() => !route.meta.hidePolicies)
</script>

<template>
    <div>
        <div>
            <slot />
        </div>
        <LocaleIsland v-if="showPolicies" name="PoliciesBlock" />
        <LazyCartDrawer v-if="cart && openCartDrawer" />
    </div>
</template>
