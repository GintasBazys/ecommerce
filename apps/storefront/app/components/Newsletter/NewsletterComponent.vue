<script setup lang="ts">
import type { TurnstileChallengeInstance } from "~/types/forms"

import TurnstileChallenge from "~/components/Forms/TurnstileChallenge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { usePostHog } from "~/composables/analytics/usePostHog"
import { useTurnstileSubmit } from "~/composables/shared/useTurnstileSubmit"
import { getApiErrorMessage } from "~~/shared/api-errors"

const posthog = usePostHog()
const challenge = useTemplateRef<TurnstileChallengeInstance>("challenge")
const { pending, submit } = useTurnstileSubmit(challenge)
const errorMessage = ref<string | null>(null)
const successMessage = ref<string | null>(null)

async function handleSubscribe(e: Event): Promise<void> {
    e.preventDefault()

    const form = e.target as HTMLFormElement
    const email = String(new FormData(form).get("email") || "").trim()

    errorMessage.value = null
    successMessage.value = null

    if (!email) {
        errorMessage.value = "Enter your email address to subscribe."
        return
    }

    try {
        await submit(async (turnstileToken) => {
            const response = await $fetch<{ success: boolean; message: string }>("/api/subscribe", {
                method: "POST",
                body: { email, turnstileToken }
            })

            successMessage.value = response.message
            posthog?.capture("newsletter_subscribed")
            form.reset()
        })
    } catch (error: unknown) {
        errorMessage.value = getApiErrorMessage(error, "We couldn't subscribe this email. Please try again.")
    }
}
</script>

<template>
    <form class="rounded-3xl border border-white/15 bg-white/5 p-4 shadow-xl sm:p-5" @submit="handleSubscribe">
        <div class="grid gap-4 xl:grid-cols-2 xl:items-start">
            <div>
                <p class="text-label-eyebrow tracking-label font-bold text-amber-100 uppercase">Newsletter</p>

                <h3 class="mt-2 text-2xl font-semibold tracking-tight text-white">Stay up to date</h3>

                <p class="mt-2 max-w-xl text-sm leading-6 text-slate-200/85">
                    Receive new arrivals, exclusive offers, and store news by email. You can unsubscribe at any time.
                </p>
            </div>

            <div>
                <label class="sr-only" for="footer-newsletter-email"> Email address </label>

                <div class="grid gap-3 sm:flex sm:items-center">
                    <input
                        id="footer-newsletter-email"
                        name="email"
                        type="email"
                        autocomplete="email"
                        placeholder="Enter your email"
                        required
                        class="min-h-12 w-full rounded-2xl border border-white/15 bg-white px-4 text-base text-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:outline-hidden sm:flex-1"
                        :aria-invalid="errorMessage ? 'true' : 'false'"
                        :aria-describedby="
                            errorMessage ? 'footer-newsletter-error' : successMessage ? 'footer-newsletter-success' : undefined
                        "
                        @input="
                            () => {
                                errorMessage = null
                                successMessage = null
                            }
                        "
                    />

                    <BaseButton type="submit" variant="accent" class="min-h-12 px-6 sm:min-w-36" :disabled="pending">
                        <span
                            v-if="pending"
                            class="mr-2 inline-flex h-4 w-4 animate-spin rounded-full border-2 border-slate-900/35 border-t-slate-900"
                            aria-hidden="true"
                        ></span>

                        {{ pending ? "Joining..." : "Join" }}
                    </BaseButton>
                </div>

                <TurnstileChallenge ref="challenge" class="mt-3" action="newsletter" />

                <p v-if="errorMessage" id="footer-newsletter-error" class="mt-3 text-sm leading-6 text-rose-200">
                    {{ errorMessage }}
                </p>

                <p v-else-if="successMessage" id="footer-newsletter-success" class="mt-3 text-sm leading-6 text-emerald-200">
                    {{ successMessage }}
                </p>

                <p v-else class="mt-3 text-sm leading-6 text-slate-300/80">We respect your privacy and never share your email address.</p>
            </div>
        </div>
    </form>
</template>
