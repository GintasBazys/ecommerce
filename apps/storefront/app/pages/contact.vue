<script setup lang="ts">
import ContactForm from "~/components/Forms/ContactForm.vue"
import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"
import { INFO_PAGES } from "~/utils/info-pages"
import {
    SUPPORT_EMAIL,
    SUPPORT_HOURS,
    SUPPORT_LOCATION,
    SUPPORT_PHONE,
    SUPPORT_PHONE_HREF,
    SUPPORT_RESPONSE_TIME
} from "~/utils/support"

useInfoPageSeo(INFO_PAGES.contact)
const page = INFO_PAGES.contact
</script>

<template>
    <InfoPage :page="page" :show-help="false">
        <InfoSection id="contact-form" title="Send us a message">
            <p class="mb-5 text-sm leading-6 text-ink-muted">
                Include your order number and the product name where relevant, so we can help on the first reply.
            </p>
            <ContactForm />
        </InfoSection>

        <template #aside>
            <section class="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="contact-details-heading">
                <h2 id="contact-details-heading" class="text-base font-bold text-ink-primary">Other ways to reach us</h2>
                <ul class="mt-4 grid gap-4 text-sm">
                    <li class="flex gap-3">
                        <img src="/images/contact/email-support.svg" alt="" width="20" height="20" class="mt-0.5 h-5 w-5 shrink-0" />
                        <div>
                            <p class="text-ink-subtle">Email</p>
                            <a :href="`mailto:${SUPPORT_EMAIL}`" class="font-semibold text-ink-primary hover:text-accent-900 hover:underline">
                                {{ SUPPORT_EMAIL }}
                            </a>
                        </div>
                    </li>
                    <li class="flex gap-3">
                        <img src="/images/contact/phone-support.svg" alt="" width="20" height="20" class="mt-0.5 h-5 w-5 shrink-0" />
                        <div>
                            <p class="text-ink-subtle">Phone</p>
                            <a :href="SUPPORT_PHONE_HREF" class="font-semibold text-ink-primary hover:text-accent-900 hover:underline">{{ SUPPORT_PHONE }}</a>
                        </div>
                    </li>
                </ul>
                <dl class="mt-5 grid gap-3 border-t border-slate-200 pt-4 text-sm">
                    <div>
                        <dt class="text-ink-subtle">Hours</dt>
                        <dd class="font-semibold text-ink-primary">{{ SUPPORT_HOURS }}</dd>
                    </div>
                    <div>
                        <dt class="text-ink-subtle">Response time</dt>
                        <dd class="font-semibold text-ink-primary">{{ SUPPORT_RESPONSE_TIME }}</dd>
                    </div>
                    <div>
                        <dt class="text-ink-subtle">Location</dt>
                        <dd class="font-semibold text-ink-primary">{{ SUPPORT_LOCATION }}</dd>
                    </div>
                </dl>
            </section>

            <nav class="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="contact-help-heading">
                <div class="flex items-center gap-3">
                    <img src="/images/contact/help-center.svg" alt="" width="20" height="20" class="h-5 w-5 shrink-0" />
                    <h2 id="contact-help-heading" class="text-base font-bold text-ink-primary">Find an answer now</h2>
                </div>
                <ul class="mt-3 grid gap-1 text-sm">
                    <li><NuxtLinkLocale to="/faq" class="block py-1 text-ink-secondary hover:text-accent-900 hover:underline">Frequently asked questions</NuxtLinkLocale></li>
                    <li><NuxtLinkLocale to="/shipping" class="block py-1 text-ink-secondary hover:text-accent-900 hover:underline">Payment & Shipping</NuxtLinkLocale></li>
                    <li><NuxtLinkLocale to="/returns" class="block py-1 text-ink-secondary hover:text-accent-900 hover:underline">Returns & Refunds</NuxtLinkLocale></li>
                </ul>
            </nav>
        </template>
    </InfoPage>
</template>
