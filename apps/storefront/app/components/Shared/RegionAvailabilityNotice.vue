<script setup lang="ts">
import { useRegionRetry } from "~/composables/shared/useRegionRetry"
import { ERROR_MESSAGES } from "~/utils/errorMessages"

const regionStore = useRegionStore()
const { status, errorMessage } = storeToRefs(regionStore)
const messages = ERROR_MESSAGES.region

const { isRetrying, hasSucceeded: retrySucceeded, retry } = useRegionRetry()

const isVisible = computed<boolean>(() => Boolean(errorMessage.value) || status.value === "error" || isRetrying.value)
const statusMessage = computed<string>(() => {
    if (retrySucceeded.value) {
        return messages.recovered
    }

    if (isRetrying.value) {
        return messages.retrying
    }

    return messages.description
})
</script>

<template>
    <section
        v-if="isVisible"
        aria-labelledby="region-availability-title"
        class="border-y border-accent-300 bg-accent-50 px-4 py-3 text-accent-950"
    >
        <div class="mx-auto flex w-full max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:px-2">
            <div>
                <h2 id="region-availability-title" class="text-sm font-bold">{{ messages.title }}</h2>
                <p class="mt-1 text-sm leading-6">
                    {{ messages.description }}
                </p>
                <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">
                    {{ statusMessage }}
                </p>
            </div>
            <button
                id="region-availability-retry"
                type="button"
                class="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-accent-950 px-5 text-sm font-semibold text-white transition hover:bg-accent-900 focus-visible:ring-2 focus-visible:ring-accent-700 focus-visible:ring-offset-2 focus-visible:ring-offset-accent-50 focus-visible:outline-hidden disabled:cursor-wait disabled:opacity-70 motion-reduce:transition-none"
                :disabled="isRetrying"
                :aria-busy="isRetrying || undefined"
                @click="retry"
            >
                {{ isRetrying ? messages.tryingAgain : messages.retry }}
            </button>
        </div>
    </section>
</template>
