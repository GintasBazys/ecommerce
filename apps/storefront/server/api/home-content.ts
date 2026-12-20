import type { H3Event } from "h3"
import type { HomeBanner, HomeContentResponse } from "~~/shared/home-content"

import { sanitizeBlogHtml } from "#server/utils/blog"
import { fetchMedusaJson, PUBLIC_CONTENT_CACHE_CONTROL } from "#server/utils/medusa-proxy"
import { definePublicCachedFunction } from "#server/utils/public-cache"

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

// Homepage banners and SEO text managed in Medusa admin, cached per language with the SEO text already sanitized.
const fetchHomeContent = definePublicCachedFunction("home-content", async (event: H3Event): Promise<HomeContentResponse> => {
    const payload = await fetchMedusaJson<StoreHomeContentResponse>(event, "/store/home-content", { method: "GET", cookie: "" })
    const seoHtml = sanitizeBlogHtml(payload.seo?.content_html)

    return {
        hero: normalizeBanners(payload.hero),
        hero_side: normalizeBanners(payload.hero_side),
        promo: normalizeBanners(payload.promo),
        seo: payload.seo?.heading && seoHtml ? { heading: payload.seo.heading, content_html: seoHtml } : null
    }
})

// Failures fall back to an empty homepage content set.
export default defineEventHandler(async (event): Promise<HomeContentResponse> => {
    try {
        const content = await fetchHomeContent(event)
        setHeader(event, "Cache-Control", PUBLIC_CONTENT_CACHE_CONTROL)
        return content
    } catch {
        setHeader(event, "Cache-Control", "no-store")
        return EMPTY_HOME_CONTENT
    }
})
