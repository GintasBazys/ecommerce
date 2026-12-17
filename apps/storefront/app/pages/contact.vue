<script setup lang="ts">
import ContactForm from "~/components/Forms/ContactForm.vue"
import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import { useInfoPage } from "~/composables/shared/useInfoPage"
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_HREF } from "~/utils/support"

const page = useInfoPage("contact")
useInfoPageSeo(page)
</script>

<template>
    <InfoPage :page="page" :show-help="false">
        <InfoSection id="contact-form" :title="$t('contact.sendMessage')">
            <p class="mb-5 text-sm leading-6 text-ink-muted">
                {{ $t("contact.sendMessageText") }}
            </p>
            <ContactForm />
        </InfoSection>

        <template #aside>
            <section class="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="contact-details-heading">
                <h2 id="contact-details-heading" class="text-base font-bold text-ink-primary">{{ $t("contact.otherWays") }}</h2>
                <ul class="mt-4 grid gap-4 text-sm">
                    <li class="flex gap-3">
                        <img src="/images/contact/email-support.svg" alt="" width="20" height="20" class="mt-0.5 h-5 w-5 shrink-0" />
                        <div>
                            <p class="text-ink-subtle">{{ $t("common.email") }}</p>
                            <a :href="`mailto:${SUPPORT_EMAIL}`" class="font-semibold text-ink-primary hover:text-accent-900 hover:underline">
                                {{ SUPPORT_EMAIL }}
                            </a>
                        </div>
                    </li>
                    <li class="flex gap-3">
                        <img src="/images/contact/phone-support.svg" alt="" width="20" height="20" class="mt-0.5 h-5 w-5 shrink-0" />
                        <div>
                            <p class="text-ink-subtle">{{ $t("common.phone") }}</p>
                            <a :href="SUPPORT_PHONE_HREF" class="font-semibold text-ink-primary hover:text-accent-900 hover:underline">{{ SUPPORT_PHONE }}</a>
                        </div>
                    </li>
                </ul>
                <dl class="mt-5 grid gap-3 border-t border-slate-200 pt-4 text-sm">
                    <div>
                        <dt class="text-ink-subtle">{{ $t("support.hoursLabel") }}</dt>
                        <dd class="font-semibold text-ink-primary">{{ $t("support.hours") }}</dd>
                    </div>
                    <div>
                        <dt class="text-ink-subtle">{{ $t("support.responseTimeLabel") }}</dt>
                        <dd class="font-semibold text-ink-primary">{{ $t("support.responseTime") }}</dd>
                    </div>
                    <div>
                        <dt class="text-ink-subtle">{{ $t("contact.location") }}</dt>
                        <dd class="font-semibold text-ink-primary">{{ $t("support.location") }}</dd>
                    </div>
                </dl>
            </section>

            <nav class="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="contact-help-heading">
                <div class="flex items-center gap-3">
                    <img src="/images/contact/help-center.svg" alt="" width="20" height="20" class="h-5 w-5 shrink-0" />
                    <h2 id="contact-help-heading" class="text-base font-bold text-ink-primary">{{ $t("contact.findAnswer") }}</h2>
                </div>
                <ul class="mt-3 grid gap-1 text-sm">
                    <li><NuxtLinkLocale to="/faq" class="block py-1 text-ink-secondary hover:text-accent-900 hover:underline">{{ $t("info.pages.faq.title") }}</NuxtLinkLocale></li>
                    <li><NuxtLinkLocale to="/shipping" class="block py-1 text-ink-secondary hover:text-accent-900 hover:underline">{{ $t("info.pages.shipping.title") }}</NuxtLinkLocale></li>
                    <li><NuxtLinkLocale to="/returns" class="block py-1 text-ink-secondary hover:text-accent-900 hover:underline">{{ $t("info.pages.returns.title") }}</NuxtLinkLocale></li>
                </ul>
            </nav>
        </template>
    </InfoPage>
</template>
