<script setup lang="ts">
import { SUPPORT_EMAIL, SUPPORT_HOURS, SUPPORT_PHONE, SUPPORT_PHONE_HREF, SUPPORT_RESPONSE_TIME } from "~/utils/support"

const { localizedPath } = useLocalizedPath()
const contactPath = computed<string>(() => localizedPath("/contact"))
</script>

<template>
    <section class="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="info-help-heading">
        <h2 id="info-help-heading" class="text-base font-bold text-slate-950">Need help?</h2>
        <p class="mt-1 text-sm leading-6 text-slate-600">Our support team replies on business days. Include your order number if you have one.</p>
        <dl class="mt-4 grid gap-3 text-sm">
            <div>
                <dt class="text-slate-500">Email</dt>
                <dd><a :href="`mailto:${SUPPORT_EMAIL}`" class="font-semibold text-slate-950 hover:text-amber-900 hover:underline">{{ SUPPORT_EMAIL }}</a></dd>
            </div>
            <div>
                <dt class="text-slate-500">Phone</dt>
                <dd><a :href="SUPPORT_PHONE_HREF" class="font-semibold text-slate-950 hover:text-amber-900 hover:underline">{{ SUPPORT_PHONE }}</a></dd>
            </div>
            <div>
                <dt class="text-slate-500">Hours</dt>
                <dd class="font-semibold text-slate-950">{{ SUPPORT_HOURS }}</dd>
            </div>
            <div>
                <dt class="text-slate-500">Response time</dt>
                <dd class="font-semibold text-slate-950">{{ SUPPORT_RESPONSE_TIME }}</dd>
            </div>
        </dl>
        <NuxtLink :to="contactPath" class="ui-btn-primary mt-5 w-full">Contact us</NuxtLink>
    </section>
</template>
