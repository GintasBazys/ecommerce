<script setup lang="ts">
import { type NuxtError, clearError } from "nuxt/app"
import { computed } from "vue"

import AppShell from "~/components/Shared/AppShell.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import NotFoundPageContent from "~/components/Shared/NotFoundPageContent.vue"
import StatusPageContent from "~/components/Shared/StatusPageContent.vue"
import { useSiteIdentity } from "~/composables/shared/useStructuredData"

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
        403: errorMessages.value.forbidden
    }

    return approvedMessages[statusCode.value] || errorMessages.value.generic
})
const route = useRoute()
const { localizedPath } = useLocalizedPath()
const homePath = computed<string>(() => localizedPath("/"))
const title = computed<string>(() => errorMessages.value.genericTitle)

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
    clearError({ redirect: homePath.value })
}
</script>

<template>
    <AppShell>
        <main class="bg-slate-50">
            <!-- Not-found errors (missing posts, categories, pages past a listing's end) share the 404 screen. -->
            <NotFoundPageContent v-if="statusCode === 404" :requested-path="route.path" />
            <StatusPageContent v-else :status="statusCode" :title="title" :message="message">
                <template #primary>
                    <BaseButton type="button" variant="accent" class="px-6" @click="backToHome">Back to homepage</BaseButton>
                </template>
            </StatusPageContent>
        </main>
    </AppShell>
</template>
