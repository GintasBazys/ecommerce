<script setup lang="ts">
import { ref, computed } from "vue"

import type { ProductReviewForm } from "../../types/product"

import BaseInput from "~/components/Forms/BaseInput.vue"
import BaseBadge from "~/components/Shared/BaseBadge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"

const props = defineProps<ProductReviewForm & { titleId?: string }>()
const emit = defineEmits<{
    (_: "submit", __: ProductReviewForm): void
    (___: "close"): void
}>()

const form = ref<ProductReviewForm>({
    title: props.title,
    content: props.content,
    rating: props.rating,
    firstName: props.firstName,
    lastName: props.lastName,
    productId: props.productId
})

const isValid = computed<boolean>(
    () => form.value.title.trim().length > 0 && form.value.content.trim().length > 0 && form.value.rating >= 1 && form.value.rating <= 5
)

const ratingName = useId()

const snackbar = ref<boolean>(false)
const snackbarText = ref<string>("")

function handleSubmit(): void {
    if (!isValid.value) {
        snackbarText.value = "Please fill in all fields and choose a rating between 1 and 5."
        snackbar.value = true
        return
    }
    emit("submit", { ...form.value })
    emit("close")
}

function handleCancel(): void {
    emit("close")
}
</script>

<template>
    <div>
        <div class="pr-12">
            <BaseBadge as="p" tone="brand" size="md">Share feedback</BaseBadge>
            <h2
                :id="titleId"
                class="mt-4 text-3xl leading-tight font-bold tracking-tighter text-ink-primary"
            >
                Write a review
            </h2>
            <p class="mt-3 max-w-136 text-sm leading-7 text-ink-muted sm:text-base">
                Let other shoppers know how the product feels, fits into daily use, and whether it met expectations.
            </p>
        </div>

        <form class="mt-6 grid gap-4" @submit.prevent="handleSubmit">
            <BaseInput id="review-title" v-model="form.title" label="Review title" type="text" placeholder="Summarize your experience" required />

            <!-- Native radios: one tab stop for the group, arrow keys to change the rating. -->
            <fieldset class="grid gap-2">
                <legend class="text-ink-primary mb-2 text-sm font-semibold">Rating</legend>
                <div class="flex flex-wrap gap-2">
                    <label v-for="value in 5" :key="value" class="cursor-pointer">
                        <input v-model.number="form.rating" type="radio" :name="ratingName" :value="value" class="peer sr-only" />
                        <span
                            class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border text-lg transition peer-focus-visible:ring-2 peer-focus-visible:ring-focus motion-reduce:transition-none"
                            :class="
                                value <= form.rating
                                    ? 'border-accent-300 bg-accent-50 text-accent-500'
                                    : 'border-slate-200 bg-white text-slate-300 hover:border-accent-200 hover:text-accent-400'
                            "
                        >
                            <span aria-hidden="true">★</span>
                            <span class="sr-only">{{ value }} star{{ value === 1 ? "" : "s" }}</span>
                        </span>
                    </label>
                </div>
            </fieldset>

            <BaseInput id="review-content" v-model="form.content" label="Review" multiline rows="5" placeholder="Share your thoughts" required />

            <div class="grid gap-4 sm:grid-cols-2">
                <BaseInput id="review-first-name" v-model="form.firstName" label="First name" type="text" placeholder="Your first name" />
                <BaseInput id="review-last-name" v-model="form.lastName" label="Last name" type="text" placeholder="Your last name" />
            </div>

            <div class="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-end">
                <BaseButton variant="secondary" class="bg-white" @click="handleCancel">Cancel</BaseButton>
                <BaseButton type="submit" variant="accent" class="px-6 motion-reduce:transition-none" :disabled="!isValid">
                    Submit review
                </BaseButton>
            </div>
        </form>

        <div v-if="snackbar" class="mt-4 rounded-2xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700" role="alert">
            {{ snackbarText }}
        </div>
    </div>
</template>
