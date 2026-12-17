<script setup lang="ts">
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_HREF } from "~/utils/support"
</script>

<template>
    <section class="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="info-help-heading">
        <h2 id="info-help-heading" class="text-base font-bold text-ink-primary">{{ $t("support.needHelp") }}</h2>
        <p class="mt-1 text-sm leading-6 text-ink-muted">{{ $t("support.needHelpText") }}</p>
        <dl class="mt-4 grid gap-3 text-sm">
            <div>
                <dt class="text-ink-subtle">{{ $t("common.email") }}</dt>
                <dd><a :href="`mailto:${SUPPORT_EMAIL}`" class="font-semibold text-ink-primary hover:text-accent-900 hover:underline">{{ SUPPORT_EMAIL }}</a></dd>
            </div>
            <div>
                <dt class="text-ink-subtle">{{ $t("common.phone") }}</dt>
                <dd><a :href="SUPPORT_PHONE_HREF" class="font-semibold text-ink-primary hover:text-accent-900 hover:underline">{{ SUPPORT_PHONE }}</a></dd>
            </div>
            <div>
                <dt class="text-ink-subtle">{{ $t("support.hoursLabel") }}</dt>
                <dd class="font-semibold text-ink-primary">{{ $t("support.hours") }}</dd>
            </div>
            <div>
                <dt class="text-ink-subtle">{{ $t("support.responseTimeLabel") }}</dt>
                <dd class="font-semibold text-ink-primary">{{ $t("support.responseTime") }}</dd>
            </div>
        </dl>
        <NuxtLinkLocale to="/contact" class="ui-btn-primary mt-5 w-full">{{ $t("nav.contactUs") }}</NuxtLinkLocale>
    </section>
</template>
