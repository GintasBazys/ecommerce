<script setup lang="ts">
import { type NuxtError, clearError } from "nuxt/app"
import { computed } from "vue"

import BaseButton from "~/components/Shared/BaseButton.vue"
import StatusPageContent from "~/components/Shared/StatusPageContent.vue"

const props = defineProps<{
    error: NuxtError
}>()

const statusCode = computed<number>(() => props.error?.statusCode || props.error?.status || 500)
const { currentLocale } = storeToRefs(useLocaleStore())
const errorMessages = computed(() => getErrorMessages(currentLocale.value).fatal)
const message = computed<string>(() => {
    if (statusCode.value >= 500) {
        return errorMessages.value.server
    }

    const approvedMessages: Record<number, string> = {
        400: errorMessages.value.badRequest,
        401: errorMessages.value.signIn,
        403: errorMessages.value.forbidden,
        404: errorMessages.value.notFound
    }

    return approvedMessages[statusCode.value] || errorMessages.value.generic
})
const { localizedPath } = useLocalizedPath()
const homePath = computed<string>(() => localizedPath("/"))
const title = computed<string>(() => (statusCode.value === 404 ? "Page not found" : "Something went wrong"))

useHead(() => ({
    title: `${statusCode.value} | Medusa Commerce`,
    meta: [
        {
            name: "description",
            content: "A storefront error occurred. Return to the homepage or continue browsing available catalog pages."
        }
    ]
}))

function backToHome() {
    clearError({ redirect: homePath.value })
}
</script>

<template>
    <main class="min-h-screen bg-slate-50">
        <StatusPageContent :status="statusCode" :title="title" :message="message">
            <template #primary>
                <BaseButton type="button" variant="accent" class="px-6" @click="backToHome">Back to homepage</BaseButton>
            </template>
        </StatusPageContent>
    </main>
</template>
