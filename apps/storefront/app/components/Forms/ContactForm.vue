<script setup lang="ts">
import type { ContactFormErrors, ContactFormState } from "~/types/contact"

import BaseInput from "~/components/Forms/BaseInput.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { usePostHog } from "~/composables/analytics/usePostHog"
import { useSnackbar } from "~/composables/shared/useSnackbar"
import { isValidEmail } from "~~/shared/validation"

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
        formErrors.value.subject = "Subject is required."
        isValid = false
    }

    if (!form.email) {
        formErrors.value.email = "Email is required."
        isValid = false
    } else if (!isValidEmail(form.email)) {
        formErrors.value.email = "Please enter a valid email."
        isValid = false
    }

    if (!form.message.trim()) {
        formErrors.value.message = "Message is required."
        isValid = false
    }

    return isValid
}

function handleSubmit(event: Event): void {
    if (!validateForm()) {
        event.preventDefault()
        errorMessage.value = "Please correct the errors below."
        return
    }

    errorMessage.value = null
    posthog?.capture("contact_form_submitted", { has_subject: !!form.subject, has_order_number: !!form.orderNumber })
}

onMounted(() => {
    if (route.query.contact !== "sent") {
        return
    }

    successMessage.value = "Message sent successfully. We will get back to you soon."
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
                label="Subject"
                name="subject"
                type="text"
                placeholder="Example: Order update"
                :error="formErrors.subject"
                required
            />
            <BaseInput
                id="contact-email"
                v-model.trim="form.email"
                label="Email"
                name="email"
                type="email"
                placeholder="name@example.com"
                :error="formErrors.email"
                required
            />
            <BaseInput id="contact-phone" v-model="form.phone" label="Phone number" name="phone" type="tel" placeholder="+370" />
            <BaseInput
                id="contact-order-number"
                v-model="form.orderNumber"
                class="md:col-span-2"
                label="Order number"
                name="orderNumber"
                type="text"
                placeholder="Optional"
            />
            <BaseInput
                id="contact-message"
                v-model="form.message"
                class="md:col-span-2"
                label="Message"
                name="message"
                multiline
                rows="6"
                placeholder="How can we help? Include any useful order or product details."
                :error="formErrors.message"
                required
            />
        </div>

        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-sm leading-6 text-ink-muted">We use your details only to reply to your message.</p>
            <BaseButton type="submit" variant="primary" class="px-7">Send message</BaseButton>
        </div>

        <AlertMessage v-if="errorMessage">{{ errorMessage }}</AlertMessage>
        <AlertMessage v-if="successMessage" tone="success">{{ successMessage }}</AlertMessage>
    </form>
</template>
