import type { ProductCategoryDTO } from "@medusajs/types"
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { CategoryImage, CategoryLink } from "~/types/category-listing"
import type { NavigationCategory } from "~/types/navigation"

import { getChildCategories } from "~/utils/categories"
import { categoryPagePath } from "~/utils/consts"
import { routeParamString } from "~/utils/routeParams"
import { ALL_PRODUCTS_HANDLES, isAllProductsHandle, type LocalizedHandles } from "~~/shared/localized-handles"

// The category behind a category page, and the heading, banner and links derived from it. The page remounts
// for each slug (NuxtPage keys on the path), so this loads once per page. It loads through useAsyncData, so
// the server's result is reused on hydration. Await it: an unknown category throws a 404 (an unreachable
// backend a 503), as the blog does.
type CategoryWithHandles = ProductCategoryDTO & { handles?: LocalizedHandles }

export async function useCategoryPageData() {
    const { $api } = useNuxtApp()
    const route = useRoute()
    const { t } = useNuxtApp().$i18n

    const categorySlug = computed<string>(() => routeParamString(route.params.slug))
    const isAllProductsPage = computed<boolean>(() => isAllProductsHandle(categorySlug.value))

    const request = useAsyncData<CategoryWithHandles | null>(`category:${categorySlug.value}`, () =>
        isAllProductsPage.value ? Promise.resolve(null) : $api<CategoryWithHandles | null>(`/api/categories/${categorySlug.value}`)
    )
    const category = computed<ProductCategoryDTO | null>(() => request.data.value ?? null)
    // The category's handle per language, for the page's useLocalizedRouteSlug.
    const categoryHandles = computed<LocalizedHandles | null>(() => (isAllProductsPage.value ? ALL_PRODUCTS_HANDLES : request.data.value?.handles ?? null))
    const categoryImage = computed<string | null>(() => {
        if (isAllProductsPage.value) {
            return null
        }

        const images = (category.value as (ProductCategoryDTO & { product_category_image?: CategoryImage[] }) | null)?.product_category_image ?? []
        return images.find((image) => image.type === "thumbnail")?.url || images.find((image) => image.url)?.url || null
    })
    // Background of the title banner: the category's own image, or a neutral store image.
    const bannerImage = computed<string>(() => categoryImage.value || "/images/hero-premium.jpg")
    const categoryPath = computed<string>(() => categoryPagePath(categorySlug.value))
    const pageHeading = computed<string>(() => (isAllProductsPage.value ? t("listing.allProductsTitle") : category.value?.name || t("listing.facets.category")))
    const basePageDescription = computed<string>(() => (isAllProductsPage.value ? t("listing.allProductsDescription") : category.value?.description || ""))
    // The parent and direct subcategories, linked under the page heading. They come from the navigation categories
    // every page loads (app/plugins/init-app.ts), which carry each category's image and handle in this language.
    const { categories: navigationCategories } = storeToRefs(useProductStore())
    const toCategoryLink = (link: NavigationCategory): CategoryLink => ({
        id: link.id,
        label: link.name,
        to: categoryPagePath(link.handle),
        imageUrl: link.imageUrl ?? null
    })
    const parentCategoryLink = computed<CategoryLink | null>(() => {
        const parentId = category.value?.parent_category_id
        const parent = parentId ? navigationCategories.value.find((item) => item.id === parentId) : undefined
        return parent ? toCategoryLink(parent) : null
    })
    const childCategoryLinks = computed<CategoryLink[]>(() =>
        category.value ? getChildCategories(navigationCategories.value, category.value.id).map(toCategoryLink) : []
    )
    const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
        { label: t("nav.home"), to: "/" },
        ...(parentCategoryLink.value ? [{ label: parentCategoryLink.value.label, to: parentCategoryLink.value.to }] : []),
        { label: pageHeading.value }
    ])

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
        categoryHandles,
        isAllProductsPage,
        categoryPath,
        pageHeading,
        basePageDescription,
        bannerImage,
        parentCategoryLink,
        childCategoryLinks,
        breadcrumbItems
    }
}
