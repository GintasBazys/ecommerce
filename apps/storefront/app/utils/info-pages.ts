import type { Translate } from "~/types/i18n"

// Copy for the help and policy pages, read by both the page (meta tags, breadcrumb structured data) and the
// island or template that renders it (heading, breadcrumbs, intro), so the two cannot drift apart.
export type InfoPageContent = {
    // Route path, e.g. "/shipping".
    path: string
    // Visible h1.
    title: string
    // Shorter title for the browser tab and search results.
    metaTitle: string
    description: string
    breadcrumbLabel: string
    intro: string
}

export const INFO_PAGE_PATHS = {
    about: "/about",
    contact: "/contact",
    faq: "/faq",
    orderStatus: "/order-status",
    privacy: "/privacy",
    returns: "/returns",
    shipping: "/shipping"
} as const

export type InfoPageId = keyof typeof INFO_PAGE_PATHS

// The page's copy, from `info.pages.<id>` in i18n/locales.
export function getInfoPage(id: InfoPageId, t: Translate): InfoPageContent {
    const copy = (field: keyof Omit<InfoPageContent, "path">): string => t(`info.pages.${id}.${field}`)

    return {
        path: INFO_PAGE_PATHS[id],
        title: copy("title"),
        metaTitle: copy("metaTitle"),
        description: copy("description"),
        breadcrumbLabel: copy("breadcrumbLabel"),
        intro: copy("intro")
    }
}
