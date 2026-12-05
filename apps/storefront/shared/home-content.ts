export type HomeBanner = {
    id: string
    title: string
    subtitle: string | null
    alt_text: string
    link_url: string
    image_url: string
    mobile_image_url: string | null
}

export type HomeSeoContent = {
    heading: string
    content_html: string
}

export type HomeContentResponse = {
    hero: HomeBanner[]
    hero_side: HomeBanner[]
    promo: HomeBanner[]
    seo: HomeSeoContent | null
}
