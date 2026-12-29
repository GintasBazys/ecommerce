<script setup lang="ts">
import BaseButton from "~/components/Shared/BaseButton.vue"
import { useApi } from "~/composables/shared/useApi"
import { SOCIAL_PROVIDER_NAMES, type SocialProvider } from "~~/shared/social-providers"

const emit = defineEmits<{ select: [provider: SocialProvider] }>()

// Not awaited: the server still waits for it, and at checkout, where this appears with the sign-in tab, the form
// doesn't wait for the buttons.
const { data: providers } = useApi<SocialProvider[]>("/api/social/providers", { default: () => [] })
</script>

<template>
    <div v-if="providers.length" class="grid gap-6">
        <p class="relative text-center text-sm text-ink-subtle">
            <span class="absolute inset-x-0 top-1/2 border-t border-slate-200" aria-hidden="true"></span>
            <span class="relative bg-white px-3">{{ $t("auth.or") }}</span>
        </p>

        <div class="flex flex-wrap gap-3">
            <BaseButton v-for="provider in providers" :key="provider" type="button" variant="secondary" class="min-h-12 grow basis-60 gap-3" @click="emit('select', provider)">
                <img :src="`/images/${provider}_login_icon.svg`" width="20" height="20" alt="" />
                {{ $t("auth.continueWith", { provider: SOCIAL_PROVIDER_NAMES[provider] }) }}
            </BaseButton>
        </div>
    </div>
</template>
