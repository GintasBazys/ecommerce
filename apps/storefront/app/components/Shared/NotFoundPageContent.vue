<script setup lang="ts">
import StatusPageContent from "~/components/Shared/StatusPageContent.vue"
import { useSiteIdentity } from "~/composables/shared/useStructuredData"
import { ERROR_MESSAGES } from "~/utils/errorMessages"

defineProps<{
    requestedPath: string
}>()

const messages = ERROR_MESSAGES.fatal
const { siteName } = useSiteIdentity()

// Every not-found screen (unknown routes, missing categories and posts, pages past the end of a listing)
// renders this component, so the status, title and noindex are set here once.
const event = useRequestEvent()
if (event) {
    setResponseStatus(event, 404)
}

useHead({
    title: () => `${messages.notFoundTitle} | ${siteName.value}`,
    meta: [{ name: "robots", content: "noindex" }]
})
</script>

<template>
    <StatusPageContent
        status="404"
        :title="messages.notFoundTitle"
        :message="messages.notFound"
    >
        <template #details>
            <p class="mx-auto mt-4 max-w-full truncate rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-ink-muted">
                {{ requestedPath }}
            </p>
        </template>
        <template #primary>
            <NuxtLinkLocale to="/" class="ui-btn-accent px-6">Back to homepage</NuxtLinkLocale>
        </template>
    </StatusPageContent>
</template>
