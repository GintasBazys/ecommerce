import type { InfoPageContent } from "~/utils/info-pages"

import { createBreadcrumbSchema, useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"

// Meta tags, a self-canonical, and breadcrumb structured data for a help or policy page.
export function useInfoPageSeo(page: InfoPageContent): void {
    const { siteName, absoluteUrl } = useSiteIdentity()

    const pageUrl = computed<string>(() => absoluteUrl(page.path))
    const metaTitle = computed<string>(() => `${page.metaTitle ?? page.title} | ${siteName.value}`)

    useSeoMeta({
        title: metaTitle,
        description: page.description,
        ogTitle: metaTitle,
        ogDescription: page.description,
        ogType: "website",
        ogUrl: pageUrl
    })

    useHead(() => ({
        link: [{ rel: "canonical", href: pageUrl.value }]
    }))

    useStructuredData(
        () =>
            createBreadcrumbSchema(
                [
                    { name: "Home", path: "/" },
                    { name: page.breadcrumbLabel, path: page.path }
                ],
                absoluteUrl
            ),
        "info-page-structured-data"
    )
}
