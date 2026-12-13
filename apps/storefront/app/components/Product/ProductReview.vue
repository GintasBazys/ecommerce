<script setup lang="ts">
import { ref, computed } from "vue"

import type { ProductReviewForm } from "../../types/product"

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
            <p
                class="bg-brand-100 text-brand-700 text-label-sm tracking-label inline-flex min-h-9 items-center rounded-full px-4 py-2 font-bold uppercase"
            >
                Share feedback
            </p>
            <h2
                :id="titleId"
                class="mt-4 text-3xl leading-tight font-bold tracking-tighter text-slate-950"
            >
                Write a review
            </h2>
            <p class="mt-3 max-w-136 text-sm leading-7 text-slate-600 sm:text-base">
                Let other shoppers know how the product feels, fits into daily use, and whether it met expectations.
            </p>
        </div>

        <form class="mt-6 grid gap-4" @submit.prevent="handleSubmit">
            <div class="grid gap-2">
                <label for="review-title" class="text-sm font-medium text-slate-700">Review title</label>
                <input
                    id="review-title"
                    v-model="form.title"
                    type="text"
                    placeholder="Summarize your experience"
                    class="min-h-12 rounded-2xl border border-slate-300 bg-white px-4 text-slate-950 placeholder:text-slate-400 focus:border-amber-300 focus:ring-2 focus:ring-amber-200 focus:outline-hidden"
                    required
                />
            </div>

            <!-- Native radios: one tab stop for the group, arrow keys to change the rating. -->
            <fieldset class="grid gap-2">
                <legend class="mb-2 text-sm font-medium text-slate-700">Rating</legend>
                <div class="flex flex-wrap gap-2">
                    <label v-for="value in 5" :key="value" class="cursor-pointer">
                        <input v-model.number="form.rating" type="radio" :name="ratingName" :value="value" class="peer sr-only" />
                        <span
                            class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border text-lg transition peer-focus-visible:ring-2 peer-focus-visible:ring-amber-300 motion-reduce:transition-none"
                            :class="
                                value <= form.rating
                                    ? 'border-amber-300 bg-amber-50 text-amber-500'
                                    : 'border-slate-200 bg-white text-slate-300 hover:border-amber-200 hover:text-amber-400'
                            "
                        >
                            <span aria-hidden="true">★</span>
                            <span class="sr-only">{{ value }} star{{ value === 1 ? "" : "s" }}</span>
                        </span>
                    </label>
                </div>
            </fieldset>

            <div class="grid gap-2">
                <label for="review-content" class="text-sm font-medium text-slate-700">Review</label>
                <textarea
                    id="review-content"
                    v-model="form.content"
                    rows="5"
                    placeholder="Share your thoughts"
                    class="rounded-2xl border border-slate-300 bg-white px-4 py-3 text-slate-950 placeholder:text-slate-400 focus:border-amber-300 focus:ring-2 focus:ring-amber-200 focus:outline-hidden"
                    required
                ></textarea>
            </div>

            <div class="grid gap-4 sm:grid-cols-2">
                <div class="grid gap-2">
                    <label for="review-first-name" class="text-sm font-medium text-slate-700">First name</label>
                    <input
                        id="review-first-name"
                        v-model="form.firstName"
                        type="text"
                        placeholder="Your first name"
                        class="min-h-12 rounded-2xl border border-slate-300 bg-white px-4 text-slate-950 placeholder:text-slate-400 focus:border-amber-300 focus:ring-2 focus:ring-amber-200 focus:outline-hidden"
                    />
                </div>
                <div class="grid gap-2">
                    <label for="review-last-name" class="text-sm font-medium text-slate-700">Last name</label>
                    <input
                        id="review-last-name"
                        v-model="form.lastName"
                        type="text"
                        placeholder="Your last name"
                        class="min-h-12 rounded-2xl border border-slate-300 bg-white px-4 text-slate-950 placeholder:text-slate-400 focus:border-amber-300 focus:ring-2 focus:ring-amber-200 focus:outline-hidden"
                    />
                </div>
            </div>

            <div class="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-end">
                <BaseButton
                    type="button"
                    class="inline-flex min-h-11 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 transition hover:border-amber-200 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:outline-hidden motion-reduce:transition-none"
                    @click="handleCancel"
                >
                    Cancel
                </BaseButton>
                <BaseButton type="submit" variant="accent" class="px-6 motion-reduce:transition-none" :disabled="!isValid">
                    Submit review
                </BaseButton>
            </div>
        </form>

        <div v-if="snackbar" class="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
            {{ snackbarText }}
        </div>
    </div>
</template>
