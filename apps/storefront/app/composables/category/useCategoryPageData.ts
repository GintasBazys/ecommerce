import type { ProductCategoryDTO } from "@medusajs/types"
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { CategoryImage, CategoryLink } from "~/types/category-listing"

import { ALL_PRODUCTS_URL_HANDLE, CATEGORY_HANDLE } from "~/utils/consts"
import { getCanonicalRouteParam, localizePath } from "~/utils/locale"

const ALL_PRODUCTS_SLUG = "all-products"
const ALL_PRODUCTS_DESCRIPTION = "Shop every product in the store. Filter by category, collection, price and availability."

// The category behind a category page, and the heading, banner and links derived from it. The page remounts
// for each slug (NuxtPage keys on the path), so this loads once per page. It loads through useAsyncData, so
// the server's result is reused on hydration. Await it: an unknown category throws a 404 (an unreachable
// backend a 503), as the blog does.
export async function useCategoryPageData() {
    const route = useRoute()
    const { currentLocale } = storeToRefs(useLocaleStore())

    const canonicalCategorySlug = computed<string>(() =>
        getCanonicalRouteParam(route.params.slug, { parentKey: "category", locale: currentLocale.value })
    )
    const isAllProductsPage = computed<boolean>(() => canonicalCategorySlug.value === ALL_PRODUCTS_SLUG)

    const request = useAsyncData<ProductCategoryDTO | null>(`category:${canonicalCategorySlug.value}`, () =>
        isAllProductsPage.value ? Promise.resolve(null) : $fetch<ProductCategoryDTO | null>(`/api/categories/${canonicalCategorySlug.value}`)
    )
    const category = computed<ProductCategoryDTO | null>(() => request.data.value ?? null)
    const categoryImage = computed<string | null>(() => {
        if (isAllProductsPage.value) {
            return null
        }

        const images = (category.value as (ProductCategoryDTO & { product_category_image?: CategoryImage[] }) | null)?.product_category_image ?? []
        return images.find((image) => image.type === "thumbnail")?.url || images.find((image) => image.url)?.url || null
    })
    // Background of the title banner: the category's own image, or a neutral store image.
    const bannerImage = computed<string>(() => categoryImage.value || "/images/hero-premium.jpg")
    const categoryPath = computed<string>(() =>
        localizePath(isAllProductsPage.value ? ALL_PRODUCTS_URL_HANDLE : `${CATEGORY_HANDLE}/${canonicalCategorySlug.value}`, currentLocale.value)
    )
    const pageHeading = computed<string>(() => (isAllProductsPage.value ? "All Products" : category.value?.name || "Category"))
    const basePageDescription = computed<string>(() => (isAllProductsPage.value ? ALL_PRODUCTS_DESCRIPTION : category.value?.description || ""))
    // Direct subcategories, shown as quick links under the page heading.
    const childCategoryLinks = computed<CategoryLink[]>(() =>
        (category.value?.category_children ?? [])
            .filter((child) => child.handle && child.name)
            .map((child) => ({ id: child.id, label: child.name, to: localizePath(`${CATEGORY_HANDLE}/${child.handle}`, currentLocale.value) }))
    )
    const breadcrumbItems = computed<BreadcrumbItem[]>(() => [{ label: "Home", to: localizePath("/", currentLocale.value) }, { label: pageHeading.value }])

    await request

    if (!isAllProductsPage.value && !category.value) {
        const upstreamDown = request.error.value && request.error.value.statusCode !== 404
        throw createError({
            statusCode: upstreamDown ? 503 : 404,
            statusMessage: upstreamDown ? "Categories are temporarily unavailable" : "Category not found",
            fatal: true
        })
    }

    return {
        category,
        isAllProductsPage,
        categoryPath,
        pageHeading,
        basePageDescription,
        bannerImage,
        childCategoryLinks,
        breadcrumbItems
    }
}
