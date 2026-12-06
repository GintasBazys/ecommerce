<script setup lang="ts">
import type { PolicyItem } from "~/types/content-pages"
import type { AppLocale } from "~/utils/locale"

import { useIslandLocale } from "~/composables/shared/useIslandLocale"

const { locale } = defineProps<{ locale: AppLocale }>()
useIslandLocale(locale)

const policies: PolicyItem[] = [
    {
        icon: "/images/policies/shipping.svg",
        title: "Free shipping",
        description: "Qualifying orders ship free with clear delivery expectations before checkout.",
        to: "/shipping",
        action: "Shipping details"
    },
    {
        icon: "/images/policies/secure-payment.svg",
        title: "Secure payment",
        description: "Protected checkout, trusted payment methods, and transparent order confirmation.",
        to: "/shipping",
        action: "Payment info"
    },
    {
        icon: "/images/policies/support.svg",
        title: "Human support",
        description: "Get help with product questions, order updates, shipping, and returns.",
        to: "/contact",
        action: "Contact support"
    }
]
const { localizedPath } = useLocalizedPath()
const localizedPolicies = computed<PolicyItem[]>(() => policies.map((policy) => ({ ...policy, to: localizedPath(policy.to) })))
</script>

<template>
    <section class="border-t border-slate-200 bg-white" aria-labelledby="policies-heading">
        <div class="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
            <h2 id="policies-heading" class="sr-only">Shop with confidence</h2>
            <ul class="grid gap-3 md:grid-cols-3">
                <li v-for="policy in localizedPolicies" :key="policy.title">
                    <NuxtLink
                        :to="policy.to"
                        class="group flex items-start gap-3 rounded-2xl p-3 transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden"
                        :aria-label="`${policy.title}: ${policy.action}`"
                    >
                        <img :src="policy.icon" alt="" class="h-10 w-10 shrink-0" loading="lazy" width="40" height="40" />
                        <span class="min-w-0">
                            <span class="block text-sm font-semibold text-slate-950">{{ policy.title }}</span>
                            <span class="mt-0.5 block text-sm leading-5 text-slate-600">{{ policy.description }}</span>
                        </span>
                    </NuxtLink>
                </li>
            </ul>
        </div>
    </section>
</template>
