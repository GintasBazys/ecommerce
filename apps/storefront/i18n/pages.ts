// Every page with its English and Lithuanian path, used by @nuxtjs/i18n (`customRoutes: "config"`) and by
// @nuxtjs/sitemap to build each page's Lithuanian URL. Keys are page files under app/pages without the extension.
// Each entry names its English path too, because the sitemap reads the key as the path when a locale has none,
// and the sitemap lists only the pages named here. The 404 catch-all is left out; it keeps its path under /lt.
// Product and category handles come from Medusa and stay the same in every locale.
//
// `robots` marks pages kept from search engines, in step with the page's own robots meta: "private" pages are
// disallowed in robots.txt, and both "private" and "noindex" pages are left out of the sitemap.
type PagePath = `/${string}`
type PageRobots = "private" | "noindex"
type PageEntry = { en: PagePath, lt: PagePath, robots?: PageRobots }

export const PAGES: Record<string, PageEntry> = {
    index: { en: "/", lt: "/" },
    about: { en: "/about", lt: "/apie-mus" },
    "account/index": { en: "/account", lt: "/paskyra", robots: "private" },
    "account/address": { en: "/account/address", lt: "/paskyra/adresai", robots: "private" },
    "account/orders/index": { en: "/account/orders", lt: "/paskyra/uzsakymai", robots: "private" },
    "account/orders/[id]": { en: "/account/orders/[id]", lt: "/paskyra/uzsakymai/[id]", robots: "private" },
    "account/profile": { en: "/account/profile", lt: "/paskyra/profilis", robots: "private" },
    "account/wishlist": { en: "/account/wishlist", lt: "/paskyra/noru-sarasas", robots: "private" },
    "blog/index": { en: "/blog", lt: "/tinklarastis" },
    "blog/[slug]": { en: "/blog/[slug]", lt: "/tinklarastis/[slug]" },
    "blog/category/[slug]": { en: "/blog/category/[slug]", lt: "/tinklarastis/kategorija/[slug]" },
    "cart/index": { en: "/cart", lt: "/krepselis", robots: "private" },
    "category/[slug]": { en: "/category/[slug]", lt: "/kategorija/[slug]" },
    checkout: { en: "/checkout", lt: "/atsiskaitymas", robots: "private" },
    contact: { en: "/contact", lt: "/kontaktai" },
    faq: { en: "/faq", lt: "/duk" },
    "order-completed": { en: "/order-completed", lt: "/uzsakymas-patvirtintas", robots: "private" },
    "order-status/index": { en: "/order-status", lt: "/uzsakymo-busena" },
    "order-status/[id]": { en: "/order-status/[id]", lt: "/uzsakymo-busena/[id]", robots: "noindex" },
    privacy: { en: "/privacy", lt: "/privatumo-politika" },
    "product/[id]": { en: "/product/[id]", lt: "/preke/[id]" },
    "register/index": { en: "/register", lt: "/registracija", robots: "noindex" },
    "register/social": { en: "/register/social", lt: "/registracija/socialinis", robots: "private" },
    "reset-password": { en: "/reset-password", lt: "/slaptazodzio-atkurimas", robots: "noindex" },
    returns: { en: "/returns", lt: "/grazinimas" },
    search: { en: "/search", lt: "/paieska", robots: "noindex" },
    shipping: { en: "/shipping", lt: "/pristatymas" },
    signin: { en: "/signin", lt: "/prisijungti", robots: "private" },
    "special-offers": { en: "/special-offers", lt: "/specialus-pasiulymai" }
}

// The table in the shape @nuxtjs/i18n's `pages` option takes.
export const LOCALIZED_PAGES = Object.fromEntries(
    Object.entries(PAGES).map(([key, { en, lt }]) => [key, { en, lt }])
)

// A page's paths in both languages. Dynamic pages need none: robots.txt rules match by prefix, so
// "/account/orders" also covers each order's page, and the sitemap never lists dynamic pages.
function staticPaths({ en, lt }: PageEntry): string[] {
    return en.includes("[") ? [] : [en, `/lt${lt}`]
}

function pathsMarked(robots: PageRobots): string[] {
    return Object.values(PAGES)
        .filter((page) => page.robots === robots)
        .flatMap(staticPaths)
}

export const PRIVATE_PATHS = pathsMarked("private")
export const NOINDEX_PATHS = pathsMarked("noindex")
