// Every page's Lithuanian path, used by @nuxtjs/i18n (`customRoutes: "config"`) and by @nuxtjs/sitemap to build
// each page's Lithuanian URL. Keys are page files under app/pages without the extension; a page's English path is
// its file route. The 404 catch-all is left out; it keeps its path under /lt. Product, category and blog handles
// come from Medusa, which can hold a Lithuanian handle for each (useLocalizedRouteSlug, the sitemap's urls.ts).
//
// `robots` marks pages kept from search engines, in step with the page's own robots meta: "private" pages are
// disallowed in robots.txt, and both "private" and "noindex" pages are left out of the sitemap.
type PagePath = `/${string}`
type PageRobots = "private" | "noindex"
type PageEntry = { lt: PagePath, robots?: PageRobots }

export const PAGES: Record<string, PageEntry> = {
    index: { lt: "/" },
    about: { lt: "/apie-mus" },
    "account/index": { lt: "/paskyra", robots: "private" },
    "account/address": { lt: "/paskyra/adresai", robots: "private" },
    "account/orders/index": { lt: "/paskyra/uzsakymai", robots: "private" },
    "account/orders/[id]": { lt: "/paskyra/uzsakymai/[id]", robots: "private" },
    "account/profile": { lt: "/paskyra/profilis", robots: "private" },
    "account/wishlist": { lt: "/paskyra/noru-sarasas", robots: "private" },
    "blog/index": { lt: "/tinklarastis" },
    "blog/[slug]": { lt: "/tinklarastis/[slug]" },
    "blog/category/[slug]": { lt: "/tinklarastis/kategorija/[slug]" },
    "cart/index": { lt: "/krepselis", robots: "private" },
    "category/[slug]": { lt: "/kategorija/[slug]" },
    checkout: { lt: "/atsiskaitymas", robots: "private" },
    contact: { lt: "/kontaktai" },
    faq: { lt: "/duk" },
    "order-completed": { lt: "/uzsakymas-patvirtintas", robots: "private" },
    "payment-return": { lt: "/mokejimo-patvirtinimas", robots: "private" },
    "order-status/index": { lt: "/uzsakymo-busena" },
    "order-status/[id]": { lt: "/uzsakymo-busena/[id]", robots: "noindex" },
    privacy: { lt: "/privatumo-politika" },
    "product/[id]": { lt: "/preke/[id]" },
    "register/index": { lt: "/registracija", robots: "noindex" },
    "register/social": { lt: "/registracija/socialinis", robots: "private" },
    "reset-password": { lt: "/slaptazodzio-atkurimas", robots: "noindex" },
    returns: { lt: "/grazinimas" },
    search: { lt: "/paieska", robots: "noindex" },
    shipping: { lt: "/pristatymas" },
    signin: { lt: "/prisijungti", robots: "private" },
    "special-offers": { lt: "/specialus-pasiulymai" }
}

// A page's English path: its file route ("account/index" is "/account", "index" is "/").
function englishPath(key: string): PagePath {
    return `/${key.replace(/(^|\/)index$/, "")}`
}

// The table in the shape @nuxtjs/i18n's `pages` option takes. It names the English path too, because the sitemap
// reads the key as the path when a locale has none.
export const LOCALIZED_PAGES = Object.fromEntries(
    Object.entries(PAGES).map(([key, { lt }]) => [key, { en: englishPath(key), lt }])
)

// A page's paths in both languages. Dynamic pages need none: robots.txt rules match by prefix, so
// "/account/orders" also covers each order's page, and the sitemap never lists dynamic pages.
function staticPaths(key: string, { lt }: PageEntry): string[] {
    return key.includes("[") ? [] : [englishPath(key), `/lt${lt}`]
}

function pathsMarked(robots: PageRobots): string[] {
    return Object.entries(PAGES)
        .filter(([, page]) => page.robots === robots)
        .flatMap(([key, page]) => staticPaths(key, page))
}

// Nuxt's name for a page's route without i18n's language suffix: "account/orders/[id]" is "account-orders-id",
// "index" stays "index" (a test checks every page against the router).
export function pageRouteName(key: string): string {
    return key === "index" ? key : key.replace(/\/index$/, "").replace(/\[(\.\.\.)?|\]/g, "").replaceAll("/", "-")
}

const ROBOTS_BY_ROUTE_NAME = new Map(Object.entries(PAGES).map(([key, page]) => [pageRouteName(key), page.robots]))

// Whether search engines may index the page with this route name, as useRouteBaseName() gives it (the router
// allows symbols). Unknown routes, such as the 404 catch-all, are not.
export function isIndexablePage(routeName: string | symbol | undefined): boolean {
    return typeof routeName === "string" && ROBOTS_BY_ROUTE_NAME.has(routeName) && !ROBOTS_BY_ROUTE_NAME.get(routeName)
}

export const PRIVATE_PATHS = pathsMarked("private")
export const NOINDEX_PATHS = pathsMarked("noindex")
