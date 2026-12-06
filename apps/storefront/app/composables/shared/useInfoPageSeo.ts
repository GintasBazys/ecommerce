import type { InfoPageContent } from "~/utils/info-pages"

import { createBreadcrumbSchema, useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"
import { createLocalizedAlternateLinks } from "~/utils/locale"

// Meta tags, a self-canonical with hreflang alternates, and breadcrumb structured data for a help or policy page.
export function useInfoPageSeo(page: InfoPageContent): void {
    const { siteName, absoluteUrl } = useSiteIdentity()
    const { localizedPath } = useLocalizedPath()

    const pagePath = computed<string>(() => localizedPath(page.path))
    const pageUrl = computed<string>(() => absoluteUrl(pagePath.value))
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
        link: [{ rel: "canonical", href: pageUrl.value }, ...createLocalizedAlternateLinks(pagePath.value, absoluteUrl)]
    }))

    useStructuredData(
        () =>
            createBreadcrumbSchema(
                [
                    { name: "Home", path: localizedPath("/") },
                    { name: page.breadcrumbLabel, path: pagePath.value }
                ],
                absoluteUrl
            ),
        "info-page-structured-data"
    )
}
