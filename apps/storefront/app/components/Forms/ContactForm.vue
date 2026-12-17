<script setup lang="ts">
import type { ContactFormErrors, ContactFormState } from "~/types/contact"

import BaseInput from "~/components/Forms/BaseInput.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { usePostHog } from "~/composables/analytics/usePostHog"
import { useSnackbar } from "~/composables/shared/useSnackbar"
import { isValidEmail } from "~~/shared/validation"

const { t } = useI18n()

const posthog = usePostHog()
const route = useRoute()
const router = useRouter()
const requestUrl = useRequestURL()
const { showSnackbar } = useSnackbar()
const formSubmitEndpoint = "https://formsubmit.co/ea50e93bb59d60512a0ab63ded1f9169"
// The form service redirects back here after sending.
const formSubmitSuccessRedirect = `${requestUrl.origin}/contact?contact=sent`

const errorMessage = ref<string | null>(null)
const successMessage = ref<string | null>(null)

const form = reactive<ContactFormState>({
    subject: "",
    email: "",
    phone: "",
    orderNumber: "",
    message: ""
})

const formErrors = ref<ContactFormErrors>({
    subject: "",
    email: "",
    message: ""
})

function validateForm(): boolean {
    let isValid = true
    formErrors.value = { subject: "", email: "", message: "" }

    if (!form.subject.trim()) {
        formErrors.value.subject = t("contact.form.subjectRequired")
        isValid = false
    }

    if (!form.email) {
        formErrors.value.email = t("validation.emailRequired")
        isValid = false
    } else if (!isValidEmail(form.email)) {
        formErrors.value.email = t("validation.emailInvalid")
        isValid = false
    }

    if (!form.message.trim()) {
        formErrors.value.message = t("contact.form.messageRequired")
        isValid = false
    }

    return isValid
}

function handleSubmit(event: Event): void {
    if (!validateForm()) {
        event.preventDefault()
        errorMessage.value = t("validation.correctErrors")
        return
    }

    errorMessage.value = null
    posthog?.capture("contact_form_submitted", { has_subject: !!form.subject, has_order_number: !!form.orderNumber })
}

onMounted(() => {
    if (route.query.contact !== "sent") {
        return
    }

    successMessage.value = t("contact.form.sent")
    showSnackbar(successMessage.value, "success")

    const query = { ...route.query }
    delete query.contact
    void router.replace({ path: route.path, query })
})
</script>

<template>
    <form class="grid gap-5" :action="formSubmitEndpoint" method="POST" @submit="handleSubmit">
        <input type="hidden" name="_subject" value="New contact form submission" />
        <input type="hidden" name="_next" :value="formSubmitSuccessRedirect" />

        <div class="grid gap-5 md:grid-cols-2">
            <BaseInput
                id="contact-subject"
                v-model="form.subject"
                class="md:col-span-2"
                :label="$t('contact.form.subject')"
                name="subject"
                type="text"
                :placeholder="$t('contact.form.subjectPlaceholder')"
                :error="formErrors.subject"
                required
            />
            <BaseInput
                id="contact-email"
                v-model.trim="form.email"
                :label="$t('common.email')"
                name="email"
                type="email"
                placeholder="name@example.com"
                :error="formErrors.email"
                required
            />
            <BaseInput id="contact-phone" v-model="form.phone" :label="$t('contact.form.phone')" name="phone" type="tel" placeholder="+370" />
            <BaseInput
                id="contact-order-number"
                v-model="form.orderNumber"
                class="md:col-span-2"
                :label="$t('contact.form.orderNumber')"
                name="orderNumber"
                type="text"
                :placeholder="$t('common.optional')"
            />
            <BaseInput
                id="contact-message"
                v-model="form.message"
                class="md:col-span-2"
                :label="$t('contact.form.message')"
                name="message"
                multiline
                rows="6"
                :placeholder="$t('contact.form.messagePlaceholder')"
                :error="formErrors.message"
                required
            />
        </div>

        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-sm leading-6 text-ink-muted">{{ $t("contact.form.privacy") }}</p>
            <BaseButton type="submit" variant="primary" class="px-7">{{ $t("contact.form.send") }}</BaseButton>
        </div>

        <AlertMessage v-if="errorMessage">{{ errorMessage }}</AlertMessage>
        <AlertMessage v-if="successMessage" tone="success">{{ successMessage }}</AlertMessage>
    </form>
</template>
