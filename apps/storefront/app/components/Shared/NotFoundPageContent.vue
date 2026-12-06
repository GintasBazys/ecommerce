<script setup lang="ts">
import StatusPageContent from "~/components/Shared/StatusPageContent.vue"

defineProps<{
    requestedPath: string
}>()

const { localizedPath } = useLocalizedPath()
const homePath = computed<string>(() => localizedPath("/"))
</script>

<template>
    <StatusPageContent
        status="404"
        title="Page not found"
        message="The page you are looking for may have moved or no longer exists. Check the address or continue shopping below."
    >
        <template #details>
            <p class="mx-auto mt-4 max-w-full truncate rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-600">
                {{ requestedPath }}
            </p>
        </template>
        <template #primary>
            <NuxtLink :to="homePath" class="ui-btn-accent px-6">Back to homepage</NuxtLink>
        </template>
    </StatusPageContent>
</template>
