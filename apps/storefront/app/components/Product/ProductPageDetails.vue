<script setup lang="ts">
import type { ProductDTO, ProductVariantDTO } from "@medusajs/types"

import { toPlainText } from "~~/shared/plainText"

const { t } = useI18n()

// The full description beside a specifications table built from the product's own fields. Rows without a
// value are left out, and variant values (SKU, material, origin) win over the product's. Weight and
// dimensions are not shown: Medusa stores them without a unit.
const { product, selectedVariant } = defineProps<{
    product: ProductDTO
    selectedVariant: ProductVariantDTO | null
}>()

type SpecRow = { label: string; value: string }

// Blank lines separate paragraphs; any markup in the copy is stripped.
const paragraphs = computed<string[]>(() =>
    (product.description ?? "")
        .split(/\n\s*\n/)
        .map((paragraph) => toPlainText(paragraph))
        .filter(Boolean)
)

function present(value: unknown): string {
    return value === null || value === undefined || value === "" ? "" : String(value)
}

const specs = computed<SpecRow[]>(() => {
    const variant = selectedVariant
    const tags = (product.tags ?? []).map((tag) => tag.value).filter(Boolean).join(", ")

    const rows: SpecRow[] = [
        { label: t("product.specs.category"), value: (product.categories ?? []).map((category) => category.name).filter(Boolean).join(", ") },
        { label: t("product.specs.collection"), value: present(product.collection?.title) },
        { label: t("product.specs.type"), value: present(product.type?.value) },
        { label: t("product.specs.material"), value: present(variant?.material ?? product.material) },
        { label: t("product.specs.origin"), value: present(variant?.origin_country ?? product.origin_country).toUpperCase() },
        { label: t("product.specs.sku"), value: present(variant?.sku) },
        { label: t("product.specs.tags"), value: tags }
    ]

    return rows.filter((row) => row.value)
})
</script>

<template>
    <section v-if="paragraphs.length || specs.length" id="details" class="scroll-mt-44 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8" aria-labelledby="product-details-heading">
        <h2 id="product-details-heading" class="text-xl font-bold tracking-tight text-ink-primary sm:text-2xl">{{ $t("product.details") }}</h2>

        <div class="mt-6 grid gap-6 lg:gap-10" :class="paragraphs.length && specs.length ? 'lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' : ''">
            <div v-if="paragraphs.length">
                <h3 class="text-base font-semibold text-ink-primary">{{ $t("product.description") }}</h3>
                <div class="mt-3 grid gap-4 text-base leading-7 text-ink-secondary">
                    <p v-for="(paragraph, index) in paragraphs" :key="index">{{ paragraph }}</p>
                </div>
            </div>

            <div v-if="specs.length" class="rounded-xl bg-surface-soft px-5 pt-4 pb-1 ring-1 ring-slate-200/80">
                <h3 class="text-base font-semibold text-ink-primary">{{ $t("product.specifications") }}</h3>
                <dl class="mt-2 divide-y divide-slate-200 text-sm">
                    <div v-for="row in specs" :key="row.label" class="flex items-baseline justify-between gap-6 py-3">
                        <dt class="shrink-0 text-ink-subtle">{{ row.label }}</dt>
                        <dd class="text-right font-medium break-words text-ink-primary">{{ row.value }}</dd>
                    </div>
                </dl>
            </div>
        </div>
    </section>
</template>
