import type { ProductDTO, ProductVariantDTO } from "@medusajs/types"

import { isVariantAvailable } from "~~/shared/variant-availability"

// The product page picks a variant through its options (Size: M, Colour: Grey) rather than a flat list of
// variant titles. A product whose variants do not all carry option values falls back to one "Option" group
// of variant titles, so every product can still be bought.

export type ProductOption = {
    id: string
    title: string
    values: string[]
}

export type ProductOptionValueState = {
    value: string
    selected: boolean
    // Some orderable variant has this value together with the other selected values.
    available: boolean
}

export type ProductOptionGroup = {
    id: string
    title: string
    selectedValue: string
    values: ProductOptionValueState[]
}

const VARIANT_TITLE_OPTION_ID = "variant-title"

type VariantOptionValue = { value?: string | null; option_id?: string | null; option?: { id?: string | null } | null }

function optionValue(variant: ProductVariantDTO | null | undefined, optionId: string): string | undefined {
    if (!variant) {
        return undefined
    }

    if (optionId === VARIANT_TITLE_OPTION_ID) {
        return variant.title || variant.id
    }

    const values = (variant.options ?? []) as VariantOptionValue[]
    return values.find((item) => (item.option_id ?? item.option?.id) === optionId)?.value ?? undefined
}

export function getProductOptions(product: ProductDTO | null | undefined, variants: ProductVariantDTO[]): ProductOption[] {
    const options = (product?.options ?? [])
        .map((option) => ({
            id: option.id,
            title: option.title,
            // Keep the product's value order, but only values some variant actually uses.
            values: (option.values ?? []).map((item) => item.value).filter((value) => variants.some((variant) => optionValue(variant, option.id) === value))
        }))
        .filter((option) => option.values.length)

    const everyVariantHasValues = variants.every((variant) => options.every((option) => optionValue(variant, option.id) !== undefined))

    if (options.length && everyVariantHasValues) {
        return options
    }

    return [{ id: VARIANT_TITLE_OPTION_ID, title: "Option", values: variants.map((variant) => optionValue(variant, VARIANT_TITLE_OPTION_ID) ?? "") }]
}

function matchesOthers(variant: ProductVariantDTO, options: ProductOption[], selected: ProductVariantDTO | null, optionId: string): boolean {
    return options.every((option) => option.id === optionId || optionValue(variant, option.id) === optionValue(selected, option.id))
}

export function getProductOptionGroups(options: ProductOption[], variants: ProductVariantDTO[], selected: ProductVariantDTO | null): ProductOptionGroup[] {
    return options.map((option) => ({
        id: option.id,
        title: option.title,
        selectedValue: optionValue(selected, option.id) ?? "",
        values: option.values.map((value) => ({
            value,
            selected: optionValue(selected, option.id) === value,
            available: variants.some(
                (variant) => optionValue(variant, option.id) === value && matchesOthers(variant, options, selected, option.id) && isVariantAvailable(variant)
            )
        }))
    }))
}

// The variant to switch to when a value is picked: the one that keeps the other selected values, else an
// orderable one with the picked value, else any with it.
export function findVariantForOptionValue(
    options: ProductOption[],
    variants: ProductVariantDTO[],
    selected: ProductVariantDTO | null,
    optionId: string,
    value: string
): ProductVariantDTO | null {
    const candidates = variants.filter((variant) => optionValue(variant, optionId) === value)

    return (
        candidates.find((variant) => matchesOthers(variant, options, selected, optionId)) ??
        candidates.find((variant) => isVariantAvailable(variant)) ??
        candidates[0] ??
        null
    )
}
