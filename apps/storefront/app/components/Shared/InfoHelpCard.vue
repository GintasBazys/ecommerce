<script setup lang="ts">
import { SUPPORT_EMAIL, SUPPORT_HOURS, SUPPORT_PHONE, SUPPORT_PHONE_HREF, SUPPORT_RESPONSE_TIME } from "~/utils/support"
</script>

<template>
    <section class="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="info-help-heading">
        <h2 id="info-help-heading" class="text-base font-bold text-ink-primary">Need help?</h2>
        <p class="mt-1 text-sm leading-6 text-ink-muted">Our support team replies on business days. Include your order number if you have one.</p>
        <dl class="mt-4 grid gap-3 text-sm">
            <div>
                <dt class="text-ink-subtle">Email</dt>
                <dd><a :href="`mailto:${SUPPORT_EMAIL}`" class="font-semibold text-ink-primary hover:text-accent-900 hover:underline">{{ SUPPORT_EMAIL }}</a></dd>
            </div>
            <div>
                <dt class="text-ink-subtle">Phone</dt>
                <dd><a :href="SUPPORT_PHONE_HREF" class="font-semibold text-ink-primary hover:text-accent-900 hover:underline">{{ SUPPORT_PHONE }}</a></dd>
            </div>
            <div>
                <dt class="text-ink-subtle">Hours</dt>
                <dd class="font-semibold text-ink-primary">{{ SUPPORT_HOURS }}</dd>
            </div>
            <div>
                <dt class="text-ink-subtle">Response time</dt>
                <dd class="font-semibold text-ink-primary">{{ SUPPORT_RESPONSE_TIME }}</dd>
            </div>
        </dl>
        <NuxtLinkLocale to="/contact" class="ui-btn-primary mt-5 w-full">Contact us</NuxtLinkLocale>
    </section>
</template>
