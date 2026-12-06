import { onScopeDispose, shallowRef } from "vue"

import type { ProductDTO, ProductVariantDTO } from "@medusajs/types"
import type { ComputedRef, Ref } from "vue"
import type { ProductCategorySummary, ProductListResponse, ProductTag } from "~/types/product"

import { PRODUCT_URL_HANDLE } from "~/utils/consts"
import { localizePath } from "~/utils/locale"

// Related products shown in the slider; one extra is fetched because the current product may be among them.
const RELATED_LIMIT = 12

function isNonEmptyString(value: unknown): value is string {
    return typeof value === "string" && value.trim().length > 0
}

function normalizeProductText(value: unknown, fallbackValue: string): string {
    return isNonEmptyString(value) ? value.trim() : fallbackValue
}

export async function useProductPageData(options: {
    handle: ComputedRef<string>
    routePath: ComputedRef<string> | Ref<string>
    regionStoreId: Ref<string | null | undefined>
    selectedCountryCode: Ref<string | null | undefined>
    regionStatus: Ref<"idle" | "loading" | "ready" | "error">
    absoluteUrl: (_path: string) => string
}) {
    const { currentLocale } = storeToRefs(useLocaleStore())
    const productParams = computed(() => ({
        handle: options.handle.value,
        locale: currentLocale.value,
        ...(options.regionStoreId.value ? { region_id: options.regionStoreId.value } : {}),
        ...(options.selectedCountryCode.value ? { country_code: options.selectedCountryCode.value } : {})
    }))

    const regionReady = computed(() => options.regionStatus.value === "ready")
    const productFetch = useFetch<ProductListResponse>("/api/products/products", {
        params: productParams,
        enabled: regionReady,
        watch: false
    })
    const { data, pending: productPending, error: productError, refresh: refreshProduct } = productFetch

    watch([productParams, regionReady], () => {
        if (regionReady.value) {
            void refreshProduct()
        }
    })

    const product = computed<ProductDTO | null>(() => data.value?.products?.[0] ?? null)
    const productNotFound = computed<boolean>(
        () => options.regionStatus.value === "ready" && !productPending.value && !productError.value && !product.value
    )
    const productTitle = computed<string>(() => normalizeProductText(product.value?.title, "Product"))
    const productSubtitle = computed<string | undefined>(() => (isNonEmptyString(product.value?.subtitle) ? product.value.subtitle.trim() : undefined))
    const productDescription = computed<string>(() =>
        normalizeProductText(
            product.value?.description || product.value?.subtitle,
            "Explore this product with clear pricing, availability, and checkout details."
        )
    )
    const productVariants = computed<ProductVariantDTO[]>(() => (Array.isArray(product.value?.variants) ? product.value.variants : []))
    const productTags = computed<ProductTag[]>(() => (Array.isArray(product.value?.tags) ? product.value.tags : []))
    const productMetadata = computed<Record<string, unknown>>(() => {
        const metadata = product.value?.metadata

        return metadata && typeof metadata === "object" ? (metadata as Record<string, unknown>) : {}
    })

    const primaryCategory = computed<ProductCategorySummary | null>(() => {
        const category = product.value?.categories?.[0]

        if (!category?.id) {
            return null
        }

        return {
            id: category.id,
            name: "name" in category && typeof category.name === "string" ? category.name : null,
            handle: "handle" in category && typeof category.handle === "string" ? category.handle : null
        }
    })

    const productPath = computed<string>(() => {
        if (product.value?.handle) {
            return localizePath(`${PRODUCT_URL_HANDLE}/${product.value.handle}`, currentLocale.value)
        }

        return localizePath(options.routePath.value, currentLocale.value)
    })

    const productUrl = computed<string>(() => options.absoluteUrl(productPath.value))

    const relatedData = shallowRef<ProductListResponse>()
    // Related products load in the browser after mount; server and hydration both render the loading state.
    const relatedPending = ref<boolean>(true)
    const relatedError = ref<unknown | null>(null)
    let activeRelatedRead: AbortController | undefined

    onScopeDispose(() => activeRelatedRead?.abort())

    async function refreshRelatedProducts(): Promise<void> {
        activeRelatedRead?.abort()
        activeRelatedRead = undefined
        const currentProductId = product.value?.id

        if (!regionReady.value || !currentProductId || !options.regionStoreId.value || !options.selectedCountryCode.value) {
            relatedData.value = undefined
            relatedPending.value = false
            relatedError.value = null
            return
        }

        const controller = new AbortController()
        activeRelatedRead = controller
        relatedPending.value = true
        relatedError.value = null

        try {
            const response = await $fetch<ProductListResponse>("/api/products/products", {
                signal: controller.signal,
                query: {
                    ...(primaryCategory.value?.id ? { category_id: primaryCategory.value.id } : {}),
                    locale: currentLocale.value,
                    region_id: options.regionStoreId.value,
                    country_code: options.selectedCountryCode.value,
                    limit: RELATED_LIMIT + 1
                }
            })

            if (!controller.signal.aborted) {
                relatedData.value = response
            }
        } catch (error) {
            if (!controller.signal.aborted) {
                relatedError.value = error
                relatedData.value = undefined
            }
        } finally {
            if (activeRelatedRead === controller) {
                activeRelatedRead = undefined
                relatedPending.value = false
            }
        }
    }

    watch(
        [() => product.value?.id, () => primaryCategory.value?.id, options.regionStoreId, options.selectedCountryCode, currentLocale, regionReady],
        () => {
            void refreshRelatedProducts()
        }
    )

    onMounted(() => {
        void refreshRelatedProducts()
    })

    const relatedProducts = computed<ProductDTO[]>(() => {
        const currentProductId = product.value?.id

        return (relatedData.value?.products ?? []).filter((item) => item.id !== currentProductId).slice(0, RELATED_LIMIT)
    })

    await productFetch

    return {
        product,
        productPending,
        productError,
        productNotFound,
        refreshProduct,
        productTitle,
        productSubtitle,
        productDescription,
        productVariants,
        productTags,
        productMetadata,
        primaryCategory,
        productPath,
        productUrl,
        relatedProducts,
        relatedPending,
        relatedError,
        refreshRelatedProducts
    }
}
