<script setup lang="ts">
import { type NuxtError, clearError } from "nuxt/app"
import { computed } from "vue"

import AppShell from "~/components/Shared/AppShell.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import NotFoundPageContent from "~/components/Shared/NotFoundPageContent.vue"
import StatusPageContent from "~/components/Shared/StatusPageContent.vue"
import { useSiteIdentity } from "~/composables/shared/useStructuredData"
import { ERROR_MESSAGES } from "~/utils/errorMessages"

const props = defineProps<{
    error: NuxtError
}>()

const statusCode = computed<number>(() => props.error?.statusCode || props.error?.status || 500)
const errorMessages = ERROR_MESSAGES.fatal
const message = computed<string>(() => {
    if (statusCode.value >= 500) {
        return errorMessages.server
    }

    const approvedMessages: Record<number, string> = {
        400: errorMessages.badRequest,
        401: errorMessages.signIn,
        403: errorMessages.forbidden
    }

    return approvedMessages[statusCode.value] || errorMessages.generic
})
const route = useRoute()

const { siteName } = useSiteIdentity()

useHead(() => ({
    title: `${statusCode.value} | ${siteName.value}`,
    meta: [
        {
            name: "description",
            content: "A storefront error occurred. Return to the homepage or continue browsing available catalog pages."
        }
    ]
}))

function backToHome() {
    clearError({ redirect: "/" })
}
</script>

<template>
    <AppShell>
        <main id="main-content" tabindex="-1" class="bg-slate-50 outline-hidden">
            <!-- Not-found errors (missing posts, categories, pages past a listing's end) share the 404 screen. -->
            <NotFoundPageContent v-if="statusCode === 404" :requested-path="route.path" />
            <StatusPageContent v-else :status="statusCode" :title="errorMessages.genericTitle" :message="message">
                <template #primary>
                    <BaseButton type="button" variant="accent" class="px-6" @click="backToHome">Back to homepage</BaseButton>
                </template>
            </StatusPageContent>
        </main>
    </AppShell>
</template>
