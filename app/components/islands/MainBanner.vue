<script setup lang="ts">
import { shallowRef } from "vue"

import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"

const heroContent = {
    titleLead: "Everyday essentials,",
    titleAccent: "considered",
    titleTail: "for wherever life takes you.",
    description: "Discover easy-to-style layers and everyday pieces chosen for comfort, versatility, and lasting wear.",
    detail: "Comfortable layers. Clear delivery. Easy returns.",
    ctaLabel: "Shop now",
    ctaTo: "/special-offers",
    secondaryLabel: "Browse all products",
    secondaryTo: ALL_PRODUCTS_URL_HANDLE,
    image: "/images/homepage-winter-lifestyle.webp",
    alt: "Person in a winter coat holding a takeaway cup under warm city lights"
} as const

const { localizedPath } = useLocalizedPath()
const heroCtaTo = computed(() => localizedPath(heroContent.ctaTo))
const heroSecondaryTo = computed(() => localizedPath(heroContent.secondaryTo))
const imageFailed = shallowRef(false)
</script>

<template>
    <section
        class="home-hero grid max-w-7xl grid-cols-1 overflow-hidden rounded-panel border border-slate-200 bg-white shadow-panel md:grid-cols-2"
        aria-labelledby="home-hero-title"
    >
        <div class="home-hero__content flex flex-col justify-center p-6 sm:p-10 lg:p-14">
            <p class="text-label-eyebrow tracking-label text-accent-900 font-bold uppercase">Everyday pieces, made easy</p>

            <h1 id="home-hero-title" class="mt-4 max-w-xl text-4xl leading-[1.02] font-semibold tracking-tight text-slate-950 text-balance sm:text-5xl lg:text-6xl">
                {{ heroContent.titleLead }}
                <span class="home-hero__title-accent block text-accent-900 font-medium italic">{{ heroContent.titleAccent }}</span>
                {{ heroContent.titleTail }}
            </h1>

            <p class="mt-5 max-w-lg text-base leading-7 text-slate-700 sm:text-lg sm:leading-8">
                {{ heroContent.description }}
            </p>

            <div class="mt-7 flex flex-wrap items-center gap-3">
                <NuxtLink :to="heroCtaTo" class="ui-btn-accent min-h-12 px-6 text-sm sm:text-base">
                    {{ heroContent.ctaLabel }}
                </NuxtLink>
                <NuxtLink :to="heroSecondaryTo" class="ui-btn-secondary min-h-12 px-5 text-sm">
                    {{ heroContent.secondaryLabel }}
                </NuxtLink>
            </div>

            <p class="mt-4 text-sm leading-6 text-slate-600">
                {{ heroContent.detail }}
            </p>
        </div>

        <div class="home-hero__media relative min-h-72 overflow-hidden bg-linear-to-br from-amber-100 via-stone-100 to-slate-200 sm:min-h-96 md:min-h-[34rem]">
            <NuxtImage
                v-if="!imageFailed"
                :src="heroContent.image"
                :alt="heroContent.alt"
                width="2048"
                height="1365"
                sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 640px"
                format="webp"
                quality="82"
                loading="eager"
                fetchpriority="high"
                :preload="{ fetchPriority: 'high' }"
                decoding="async"
                class="home-hero__image absolute inset-0 h-full w-full object-cover object-[68%_center]"
                @error="imageFailed = true"
            />
            <div v-else class="absolute inset-0 bg-linear-to-br from-amber-100 via-stone-100 to-slate-200" aria-hidden="true"></div>

        </div>
    </section>
</template>

<style scoped>
.home-hero {
    width: calc(100% - 2rem);
    margin: 2rem auto 0;
}

.home-hero__image {
    object-position: 68% center;
}

@media (min-width: 640px) {
    .home-hero {
        width: calc(100% - 3rem);
        margin-top: 2.5rem;
    }
}

@media (min-width: 1024px) {
    .home-hero {
        width: calc(100% - 4rem);
        margin-top: 3rem;
    }
}

@media (prefers-reduced-motion: no-preference) {
    .home-hero__content {
        animation: home-hero-content-enter 720ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
    }

    .home-hero__image {
        animation: home-hero-image-enter 950ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
    }
}

@keyframes home-hero-content-enter {
    from {
        opacity: 0.55;
        transform: translateY(22px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}

@keyframes home-hero-image-enter {
    from {
        transform: scale(1.075);
    }

    to {
        transform: scale(1);
    }
}

</style>
