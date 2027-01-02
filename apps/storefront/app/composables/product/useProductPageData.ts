import { onScopeDispose, shallowRef } from "vue"

import type { ProductDTO, ProductVariantDTO } from "@medusajs/types"
import type { ComputedRef, Ref } from "vue"
import type { ProductCategorySummary, ProductListResponse, ProductPageResponse, ProductTag } from "~/types/product"
import type { LocalizedHandles } from "~~/shared/localized-handles"
import type { ProductCardProduct } from "~~/shared/product-card"

import { useApi } from "~/composables/shared/useApi"
import { useRegionRetry } from "~/composables/shared/useRegionRetry"
import { useSiteIdentity } from "~/composables/shared/useStructuredData"
import { productPagePath } from "~/utils/consts"

// Related products shown in the slider; one extra is fetched because the current product may be among them.
const RELATED_LIMIT = 12

// What the page shows: a placeholder, the load error, "not found" or the product.
export type ProductLoadState = "loading" | "error" | "missing" | "ready"

function isNonEmptyString(value: unknown): value is string {
    return typeof value === "string" && value.trim().length > 0
}

function normalizeProductText(value: unknown, fallbackValue: string): string {
    return isNonEmptyString(value) ? value.trim() : fallbackValue
}

export async function useProductPageData(options: {
    handle: ComputedRef<string>
    regionStoreId: Ref<string | null | undefined>
    selectedCountryCode: Ref<string | null | undefined>
    regionStatus: Ref<"idle" | "loading" | "ready" | "error">
}) {
    const { $api } = useNuxtApp()
    const event = useRequestEvent()
    const { pageUrl } = useSiteIdentity()
    const { retry: retryRegion } = useRegionRetry()
    const { t } = useNuxtApp().$i18n
    const productParams = computed(() => ({
        handle: options.handle.value,
        ...(options.regionStoreId.value ? { region_id: options.regionStoreId.value } : {}),
        ...(options.selectedCountryCode.value ? { country_code: options.selectedCountryCode.value } : {}),
    }))

    const regionReady = computed(() => options.regionStatus.value === "ready")
    const productFetch = useApi<ProductPageResponse>("/api/products/product", {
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

    const product = computed<ProductDTO | null>(() => data.value?.product ?? null)
    // The product's handle in every language, for useLocalizedRouteSlug.
    const productHandles = computed<LocalizedHandles | null>(() => (product.value ? (data.value?.handles ?? null) : null))
    const loadState = computed<ProductLoadState>(() => {
        if (productPending.value) {
            return "loading"
        }
        if (options.regionStatus.value === "error" || productError.value) {
            return "error"
        }
        if (product.value) {
            return "ready"
        }

        // Without the region the product has not been asked for yet, so it cannot be called missing.
        return regionReady.value ? "missing" : "loading"
    })

    function retryLoad(): Promise<void> {
        return options.regionStatus.value === "error" ? retryRegion() : refreshProduct()
    }

    const productTitle = computed<string>(() => normalizeProductText(product.value?.title, t("product.fallbackTitle")))
    const productSubtitle = computed<string | undefined>(() => (isNonEmptyString(product.value?.subtitle) ? product.value.subtitle.trim() : undefined))
    const productDescription = computed<string>(() =>
        normalizeProductText(
            product.value?.description || product.value?.subtitle,
            t("product.fallbackDescription")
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

    // The product is fetched by this handle, so the path follows the route even before the product loads.
    const productPath = computed<string>(() => productPagePath(options.handle.value))

    const productUrl = computed<string>(() => pageUrl(productPath.value))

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
            const response = await $api<ProductListResponse>("/api/products/products", {
                signal: controller.signal,
                query: {
                    ...(primaryCategory.value?.id ? { category_id: primaryCategory.value.id } : {}),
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
        [() => product.value?.id, () => primaryCategory.value?.id, options.regionStoreId, options.selectedCountryCode, regionReady],
        () => {
            void refreshRelatedProducts()
        }
    )

    onMounted(() => {
        void refreshRelatedProducts()
    })

    const relatedProducts = computed<ProductCardProduct[]>(() => {
        const currentProductId = product.value?.id

        return (relatedData.value?.products ?? []).filter((item) => item.id !== currentProductId).slice(0, RELATED_LIMIT)
    })

    await productFetch

    // A failed load is a 503, never a 200 or a missing product, so crawlers retry and keep the page they know.
    if (event && loadState.value === "error") {
        setResponseStatus(event, 503)
    }

    return {
        product,
        productHandles,
        loadState,
        retryLoad,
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
