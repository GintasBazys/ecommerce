<script setup lang="ts">
import type { HomeBanner } from "~~/shared/home-content"

import NuxtImage from "~/components/Shared/NuxtImage.vue"

defineProps<{
    banners: HomeBanner[]
}>()
</script>

<template>
    <section v-if="banners.length" class="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6" :aria-label="$t('home.promotions')">
        <ul class="grid gap-3 sm:grid-cols-3">
            <li v-for="banner in banners.slice(0, 3)" :key="banner.id">
                <NuxtLinkLocale
                    :to="banner.link_url"
                    class="group block overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:shadow-card focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                >
                    <NuxtImage
                        :src="banner.image_url"
                        :alt="banner.alt_text"
                        width="800"
                        height="400"
                        sizes="xs:100vw sm:33vw lg:410px"
                        loading="lazy"
                        class="aspect-2/1 w-full object-cover"
                    />
                    <span class="block px-4 py-3">
                        <span class="block font-semibold text-ink-primary group-hover:text-accent-900">{{ banner.title }}</span>
                        <span v-if="banner.subtitle" class="mt-0.5 block text-sm text-ink-muted">{{ banner.subtitle }}</span>
                    </span>
                </NuxtLinkLocale>
            </li>
        </ul>
    </section>
</template>
