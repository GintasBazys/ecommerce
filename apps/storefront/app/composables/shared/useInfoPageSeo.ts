import { createBreadcrumbSchema, type SchemaNode, useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"
import { createLocalizedAlternateLinks } from "~/utils/locale"

// Meta tags, a self-canonical with hreflang alternates, and breadcrumb structured data for a help or policy page.
// `path` is the unlocalized route ("/shipping"); extra schema nodes (e.g. FAQPage) join the same graph.
export function useInfoPageSeo(options: {
    title: string
    description: string
    path: string
    breadcrumbLabel: string
    schemas?: () => SchemaNode[]
}): void {
    const { siteName, absoluteUrl } = useSiteIdentity()
    const { localizedPath } = useLocalizedPath()

    const pagePath = computed<string>(() => localizedPath(options.path))
    const pageUrl = computed<string>(() => absoluteUrl(pagePath.value))
    const metaTitle = computed<string>(() => `${options.title} | ${siteName.value}`)

    useSeoMeta({
        title: metaTitle,
        description: options.description,
        ogTitle: metaTitle,
        ogDescription: options.description,
        ogType: "website",
        ogUrl: pageUrl
    })

    useHead(() => ({
        link: [{ rel: "canonical", href: pageUrl.value }, ...createLocalizedAlternateLinks(pagePath.value, absoluteUrl)]
    }))

    useStructuredData(
        () => [
            createBreadcrumbSchema(
                [
                    { name: "Home", path: localizedPath("/") },
                    { name: options.breadcrumbLabel, path: pagePath.value }
                ],
                absoluteUrl
            ),
            ...(options.schemas?.() ?? [])
        ],
        "info-page-structured-data"
    )
}
