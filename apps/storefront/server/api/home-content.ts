import type { HomeBanner, HomeContentResponse } from "~~/shared/home-content"

import { sanitizeBlogHtml } from "#server/utils/blog"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { DEFAULT_LOCALE, normalizeLocale } from "~~/shared/route-slugs"

type StoreHomeBanner = Partial<HomeBanner>

type StoreHomeContentResponse = {
    hero?: StoreHomeBanner[]
    hero_side?: StoreHomeBanner[]
    promo?: StoreHomeBanner[]
    seo?: { heading?: string; content_html?: string } | null
}

const EMPTY_HOME_CONTENT: HomeContentResponse = { hero: [], hero_side: [], promo: [], seo: null }

function normalizeBanners(banners: StoreHomeBanner[] | undefined): HomeBanner[] {
    return (banners ?? []).flatMap((banner) => {
        if (!banner?.id || !banner.image_url || !banner.link_url) {
            return []
        }

        return [
            {
                id: banner.id,
                title: banner.title || "",
                subtitle: banner.subtitle || null,
                alt_text: banner.alt_text || banner.title || "",
                link_url: banner.link_url,
                image_url: banner.image_url,
                mobile_image_url: banner.mobile_image_url || null
            }
        ]
    })
}

// Homepage banners and SEO text managed in Medusa admin. Failures fall back to an empty homepage content set.
export default defineEventHandler(async (event): Promise<HomeContentResponse> => {
    const locale = normalizeLocale(getQuery(event).locale) ?? DEFAULT_LOCALE

    try {
        const payload = await fetchMedusaJson<StoreHomeContentResponse>(event, `/store/home-content?locale=${locale}`, { method: "GET" })
        setHeader(event, "Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=300")

        const seoHtml = sanitizeBlogHtml(payload.seo?.content_html)

        return {
            hero: normalizeBanners(payload.hero),
            hero_side: normalizeBanners(payload.hero_side),
            promo: normalizeBanners(payload.promo),
            seo: payload.seo?.heading && seoHtml ? { heading: payload.seo.heading, content_html: seoHtml } : null
        }
    } catch {
        setHeader(event, "Cache-Control", "no-store")
        return EMPTY_HOME_CONTENT
    }
})
