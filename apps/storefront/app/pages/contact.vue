<script setup lang="ts">
import ContactForm from "~/components/Forms/ContactForm.vue"
import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"
import {
    SUPPORT_EMAIL,
    SUPPORT_HOURS,
    SUPPORT_LOCATION,
    SUPPORT_PHONE,
    SUPPORT_PHONE_HREF,
    SUPPORT_RESPONSE_TIME
} from "~/utils/support"

const { localizedPath } = useLocalizedPath()
const faqPath = computed<string>(() => localizedPath("/faq"))
const shippingPath = computed<string>(() => localizedPath("/shipping"))
const returnsPath = computed<string>(() => localizedPath("/returns"))

useInfoPageSeo({
    title: "Contact us",
    description: "Contact Medusa Commerce customer support by form, email or phone for help with orders, delivery, returns and products.",
    path: "/contact",
    breadcrumbLabel: "Contact"
})
</script>

<template>
    <InfoPage
        title="Contact us"
        breadcrumb-label="Contact"
        intro="Questions about an order, delivery, a return or a product? Send us a message and we will get back to you."
        :show-help="false"
    >
        <InfoSection id="contact-form" title="Send us a message">
            <p class="mb-5 text-sm leading-6 text-slate-600">
                Include your order number and the product name where relevant, so we can help on the first reply.
            </p>
            <ContactForm />
        </InfoSection>

        <template #aside>
            <section class="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="contact-details-heading">
                <h2 id="contact-details-heading" class="text-base font-bold text-slate-950">Other ways to reach us</h2>
                <ul class="mt-4 grid gap-4 text-sm">
                    <li class="flex gap-3">
                        <img src="/images/contact/email-support.svg" alt="" width="20" height="20" class="mt-0.5 h-5 w-5 shrink-0" />
                        <div>
                            <p class="text-slate-500">Email</p>
                            <a :href="`mailto:${SUPPORT_EMAIL}`" class="font-semibold text-slate-950 hover:text-amber-900 hover:underline">
                                {{ SUPPORT_EMAIL }}
                            </a>
                        </div>
                    </li>
                    <li class="flex gap-3">
                        <img src="/images/contact/phone-support.svg" alt="" width="20" height="20" class="mt-0.5 h-5 w-5 shrink-0" />
                        <div>
                            <p class="text-slate-500">Phone</p>
                            <a :href="SUPPORT_PHONE_HREF" class="font-semibold text-slate-950 hover:text-amber-900 hover:underline">{{ SUPPORT_PHONE }}</a>
                        </div>
                    </li>
                </ul>
                <dl class="mt-5 grid gap-3 border-t border-slate-200 pt-4 text-sm">
                    <div>
                        <dt class="text-slate-500">Hours</dt>
                        <dd class="font-semibold text-slate-950">{{ SUPPORT_HOURS }}</dd>
                    </div>
                    <div>
                        <dt class="text-slate-500">Response time</dt>
                        <dd class="font-semibold text-slate-950">{{ SUPPORT_RESPONSE_TIME }}</dd>
                    </div>
                    <div>
                        <dt class="text-slate-500">Location</dt>
                        <dd class="font-semibold text-slate-950">{{ SUPPORT_LOCATION }}</dd>
                    </div>
                </dl>
            </section>

            <nav class="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="contact-help-heading">
                <div class="flex items-center gap-3">
                    <img src="/images/contact/help-center.svg" alt="" width="20" height="20" class="h-5 w-5 shrink-0" />
                    <h2 id="contact-help-heading" class="text-base font-bold text-slate-950">Find an answer now</h2>
                </div>
                <ul class="mt-3 grid gap-1 text-sm">
                    <li><NuxtLink :to="faqPath" class="block py-1 text-slate-700 hover:text-amber-900 hover:underline">Frequently asked questions</NuxtLink></li>
                    <li><NuxtLink :to="shippingPath" class="block py-1 text-slate-700 hover:text-amber-900 hover:underline">Payment & Shipping</NuxtLink></li>
                    <li><NuxtLink :to="returnsPath" class="block py-1 text-slate-700 hover:text-amber-900 hover:underline">Returns & Refunds</NuxtLink></li>
                </ul>
            </nav>
        </template>
    </InfoPage>
</template>
