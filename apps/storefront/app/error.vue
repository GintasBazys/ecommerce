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
const { t } = useI18n()
const message = computed<string>(() => {
    if (statusCode.value >= 500) {
        return t("errors.fatal.server")
    }

    const approvedMessages: Record<number, string> = {
        400: t("errors.fatal.badRequest"),
        401: t("api.signInRequired"),
        403: t("errors.fatal.forbidden")
    }

    return approvedMessages[statusCode.value] || t("errors.fatal.generic")
})
const route = useRoute()

const { siteName } = useSiteIdentity()

useHead(() => ({
    title: `${statusCode.value} | ${siteName.value}`,
    meta: [
        {
            name: "description",
            content: t("errors.fatal.metaDescription")
        }
    ]
}))

function backToHome() {
    clearError({ redirect: "/" })
}
</script>

<template>
    <AppShell>
        <div class="bg-surface-soft">
            <!-- Not-found errors (missing posts, categories, pages past a listing's end) share the 404 screen. -->
            <NotFoundPageContent v-if="statusCode === 404" :requested-path="route.path" />
            <StatusPageContent v-else :status="statusCode" :title="$t('errors.fatal.genericTitle')" :message="message">
                <template #primary>
                    <BaseButton type="button" variant="accent" class="px-6" @click="backToHome">{{ $t("errors.backToHome") }}</BaseButton>
                </template>
            </StatusPageContent>
        </div>
    </AppShell>
</template>
