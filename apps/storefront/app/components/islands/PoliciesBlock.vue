<script setup lang="ts">
import type { PolicyItem } from "~/types/content-pages"

const { t } = useI18n()

const policies: PolicyItem[] = [
    {
        icon: "/images/policies/shipping.svg",
        title: t("policies.shipping.title"),
        description: t("policies.shipping.text"),
        to: "/shipping",
        action: t("policies.shipping.action")
    },
    {
        icon: "/images/policies/secure-payment.svg",
        title: t("policies.payment.title"),
        description: t("policies.payment.text"),
        to: "/shipping",
        action: t("policies.payment.action")
    },
    {
        icon: "/images/policies/support.svg",
        title: t("policies.support.title"),
        description: t("policies.support.text"),
        to: "/contact",
        action: t("policies.support.action")
    }
]
</script>

<template>
    <section class="border-t border-slate-200 bg-white" aria-labelledby="policies-heading">
        <div class="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
            <h2 id="policies-heading" class="sr-only">{{ $t("policies.heading") }}</h2>
            <ul class="grid gap-3 md:grid-cols-3">
                <li v-for="policy in policies" :key="policy.title">
                    <NuxtLinkLocale
                        :to="policy.to"
                        class="group flex items-start gap-3 rounded-2xl p-3 transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                        :aria-label="`${policy.title}: ${policy.action}`"
                    >
                        <img :src="policy.icon" alt="" class="h-10 w-10 shrink-0" loading="lazy" width="40" height="40" />
                        <span class="min-w-0">
                            <span class="block text-sm font-semibold text-ink-primary">{{ policy.title }}</span>
                            <span class="mt-0.5 block text-sm leading-5 text-ink-muted">{{ policy.description }}</span>
                        </span>
                    </NuxtLinkLocale>
                </li>
            </ul>
        </div>
    </section>
</template>
