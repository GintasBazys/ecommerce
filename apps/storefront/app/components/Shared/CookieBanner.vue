<script setup lang="ts">
import BaseBadge from "~/components/Shared/BaseBadge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { useCookieConsent } from "~/composables/shared/useCookieConsent"
import { useReturnFocus } from "~/composables/shared/useReturnFocus"
import { focusMainContent } from "~/utils/mainContent"

const { accept, decline, isBannerOpen, isBannerVisible } = useCookieConsent()
const canRenderBanner = ref<boolean>(false)
const bannerRef = useTemplateRef<HTMLElement>("banner")
const headingId = useId()

// When the shopper opens the banner from "Cookie settings", focus moves into it and back to that control
// once they choose. The first-visit banner does not take focus from the page.
const openedByShopper = computed<boolean>(() => isBannerOpen.value && canRenderBanner.value)
useReturnFocus(bannerRef, openedByShopper, (banner) => banner.focus())

// Choosing removes the focused button. On the first-visit banner there is no control to go back to,
// so keyboard users continue from the page's main content instead of the top of the document.
function choose(action: () => void): void {
    const continueInMain = !openedByShopper.value && !!bannerRef.value?.contains(document.activeElement)
    action()

    if (continueInMain) {
        nextTick(focusMainContent)
    }
}

onMounted(() => {
    window.setTimeout(() => {
        canRenderBanner.value = true
    }, 800)
})
</script>

<template>
    <Teleport to="body">
        <div v-if="canRenderBanner && isBannerVisible" class="fixed inset-x-0 bottom-0 z-90 px-4 pb-4 sm:px-6 lg:px-8">
            <section
                ref="banner"
                class="mx-auto w-full max-w-5xl rounded-3xl border border-slate-200 bg-white/95 p-4 text-ink-primary outline-hidden sm:p-5"
                role="region"
                aria-label="Cookie preferences"
                :aria-describedby="headingId"
                tabindex="-1"
            >
                <div class="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div class="max-w-3xl">
                        <BaseBadge tone="neutral">Cookie preferences</BaseBadge>
                        <h2 :id="headingId" class="mt-3 text-lg font-semibold tracking-tight text-ink-primary sm:text-xl">
                            We use necessary cookies to keep the shop working and analytics cookies to understand site usage.
                        </h2>
                        <p class="mt-2 text-sm leading-6 text-ink-muted">
                            Analytics are optional and only start if you accept. Declining will not affect checkout, account access, or cart
                            features.
                            <NuxtLinkLocale to="/privacy" class="font-semibold text-ink-primary underline-offset-2 transition hover:underline">
                                Read the privacy policy
                            </NuxtLinkLocale>
                        </p>
                    </div>

                    <div class="grid gap-3 sm:grid-cols-2 lg:min-w-76">
                        <BaseButton variant="primary" class="min-h-12 px-6" @click="choose(accept)">Accept</BaseButton>
                        <BaseButton variant="secondary" class="min-h-12 bg-white px-6" @click="choose(decline)">Decline</BaseButton>
                    </div>
                </div>
            </section>
        </div>
    </Teleport>
</template>
