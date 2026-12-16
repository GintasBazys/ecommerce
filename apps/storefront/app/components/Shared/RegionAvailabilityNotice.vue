<script setup lang="ts">
import BaseButton from "~/components/Shared/BaseButton.vue"
import { useRegionRetry } from "~/composables/shared/useRegionRetry"

const regionStore = useRegionStore()
const { status, errorMessage } = storeToRefs(regionStore)
const { t } = useI18n()

const { isRetrying, hasSucceeded: retrySucceeded, retry } = useRegionRetry()

const isVisible = computed<boolean>(() => Boolean(errorMessage.value) || status.value === "error" || isRetrying.value)
const statusMessage = computed<string>(() => {
    if (retrySucceeded.value) {
        return t("errors.region.recovered")
    }

    if (isRetrying.value) {
        return t("errors.region.retrying")
    }

    return t("errors.region.description")
})
</script>

<template>
    <section
        v-if="isVisible"
        aria-labelledby="region-availability-title"
        class="border-warning-300 bg-warning-50 text-warning-950 border-y px-4 py-3"
    >
        <div class="mx-auto flex w-full max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:px-2">
            <div>
                <h2 id="region-availability-title" class="text-sm font-bold">{{ $t("errors.region.title") }}</h2>
                <p class="mt-1 text-sm leading-6">
                    {{ $t("errors.region.description") }}
                </p>
                <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">
                    {{ statusMessage }}
                </p>
            </div>
            <BaseButton id="region-availability-retry" variant="primary" class="shrink-0" :loading="isRetrying" @click="retry">
                {{ isRetrying ? $t("errors.region.tryingAgain") : $t("errors.region.retry") }}
            </BaseButton>
        </div>
    </section>
</template>
