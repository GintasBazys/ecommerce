// Translated paths for every page, used by @nuxtjs/i18n (`customRoutes: "config"`) and by @nuxtjs/sitemap to
// build each page's Lithuanian URL. Keys are page files under app/pages without the extension. Each entry names
// its English path too, because the sitemap reads the key as the path when a locale has none, and the sitemap
// lists only the pages named here. The 404 catch-all is left out; it keeps its path under the /lt prefix.
// Product and category handles come from Medusa and stay the same in every locale.
type PagePath = `/${string}`

export const LOCALIZED_PAGES: Record<string, { en: PagePath, lt: PagePath }> = {
    index: { en: "/", lt: "/" },
    about: { en: "/about", lt: "/apie-mus" },
    "account/index": { en: "/account", lt: "/paskyra" },
    "account/address": { en: "/account/address", lt: "/paskyra/adresai" },
    "account/orders/index": { en: "/account/orders", lt: "/paskyra/uzsakymai" },
    "account/orders/[id]": { en: "/account/orders/[id]", lt: "/paskyra/uzsakymai/[id]" },
    "account/profile": { en: "/account/profile", lt: "/paskyra/profilis" },
    "account/wishlist": { en: "/account/wishlist", lt: "/paskyra/noru-sarasas" },
    "blog/index": { en: "/blog", lt: "/tinklarastis" },
    "blog/[slug]": { en: "/blog/[slug]", lt: "/tinklarastis/[slug]" },
    "blog/category/[slug]": { en: "/blog/category/[slug]", lt: "/tinklarastis/kategorija/[slug]" },
    "cart/index": { en: "/cart", lt: "/krepselis" },
    "category/[slug]": { en: "/category/[slug]", lt: "/kategorija/[slug]" },
    checkout: { en: "/checkout", lt: "/atsiskaitymas" },
    contact: { en: "/contact", lt: "/kontaktai" },
    faq: { en: "/faq", lt: "/duk" },
    "order-completed": { en: "/order-completed", lt: "/uzsakymas-patvirtintas" },
    "order-status/index": { en: "/order-status", lt: "/uzsakymo-busena" },
    "order-status/[id]": { en: "/order-status/[id]", lt: "/uzsakymo-busena/[id]" },
    privacy: { en: "/privacy", lt: "/privatumo-politika" },
    "product/[id]": { en: "/product/[id]", lt: "/preke/[id]" },
    "register/index": { en: "/register", lt: "/registracija" },
    "register/social": { en: "/register/social", lt: "/registracija/socialinis" },
    "reset-password": { en: "/reset-password", lt: "/slaptazodzio-atkurimas" },
    returns: { en: "/returns", lt: "/grazinimas" },
    search: { en: "/search", lt: "/paieska" },
    shipping: { en: "/shipping", lt: "/pristatymas" },
    signin: { en: "/signin", lt: "/prisijungti" },
    "special-offers": { en: "/special-offers", lt: "/specialus-pasiulymai" }
}

const ENGLISH_TO_LITHUANIAN_SEGMENT = new Map<string, string>()
for (const { en, lt } of Object.values(LOCALIZED_PAGES)) {
    const enSegments = en.split("/")
    const ltSegments = lt.split("/")
    enSegments.forEach((segment, index) => {
        const translated = ltSegments[index]
        if (segment && translated && !segment.startsWith("[")) {
            ENGLISH_TO_LITHUANIAN_SEGMENT.set(segment, translated)
        }
    })
}

// Adds the /lt form of each English path pattern (such as "/account/**") for config that matches URLs directly:
// robots.txt rules and sitemap exclusions.
export function withLithuanianPaths(paths: string[]): string[] {
    const lithuanian = paths.map((path) => {
        const translated = path
            .split("/")
            .map((segment) => ENGLISH_TO_LITHUANIAN_SEGMENT.get(segment) ?? segment)
            .join("/")
        return `/lt${translated === "/" ? "" : translated}`
    })
    return [...paths, ...lithuanian]
}
