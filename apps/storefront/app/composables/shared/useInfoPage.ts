import type { InfoPageContent } from "~/types/info-page"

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

// A help or policy page's copy in the page's language, from `info.pages.<id>` in i18n/locales.
export function useInfoPage(id: InfoPageId): InfoPageContent {
    const { t } = useNuxtApp().$i18n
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
