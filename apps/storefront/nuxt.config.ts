import tailwindcss from "@tailwindcss/vite"

import { LOCALIZED_PAGES, NOINDEX_PATHS, PRIVATE_PATHS } from "./i18n/pages"
import { DEFAULT_SHOP_LOCALE, SHOP_LANGUAGE_NAMES, SHOP_LANGUAGES, SHOP_LOCALES } from "./shared/locales"

// Hosts @nuxt/image may optimize. IMAGE_DOMAINS (comma separated, set at build time) adds the
// production backend or file storage host. Never list a host that reaches this storefront, localhost included: one
// /_ipx address nested in another would make the server call itself over and over. Development needs localhost for
// the local backend's uploads.
const imageDomains = [
    "medusa-public-images.s3.eu-west-1.amazonaws.com",
    "api.medusa-commerce.de",
    "cdn.visa.com",
    ...(process.env.NODE_ENV === "development" ? ["localhost"] : []),
    ...(process.env.IMAGE_DOMAINS || "")
        .split(",")
        .map((domain) => domain.trim())
        .filter(Boolean)
]

export default defineNuxtConfig({
    compatibilityDate: "2026-12-19",

    experimental: {
        componentIslands: true
    },

    // The stylesheet is served as one cacheable file instead of being inlined into every HTML response
    // (it was about 88 KB of each page), so repeat visits and client-side navigation skip it.
    features: {
        inlineStyles: false
    },

    nitro: {
        // Brotli and gzip copies of the built assets, served when the browser accepts them.
        compressPublicAssets: { brotli: true, gzip: true },
        // Cached functions (server/utils/public-cache.ts) keep their entries here, in this process's memory. Nitro's
        // default store never evicts, so a key built from request input could grow it without limit; this one
        // drops the least recently used entries past 500 or 32 MB.
        storage: {
            cache: { driver: "lru-cache", max: 500, maxSize: 32 * 1024 * 1024 }
        }
    },

    app: {
        head: {
            charset: "utf-8",
            viewport: "width=device-width, initial-scale=1",
            meta: [
                {
                    name: "description",
                    content: "Shop curated products with clear pricing, availability, secure checkout, and regional delivery."
                }
            ]
        }
    },

    css: ["@/assets/css/tailwind.css"],

    image: {
        inject: true,
        domains: [...new Set(imageDomains)],
        // Merged with the default screens (sm to 2xl). `xs` gives components a named base size such as
        // "xs:100vw lg:480px"; an unprefixed vw value is sized against a 1px screen and yields invalid srcsets.
        screens: { xs: 320 }
    },

    // Archivo is downloaded from Google Fonts at build time and served from this site (/_fonts), with
    // size-matched fallback faces so text does not shift when it loads. No third-party connection.
    fonts: {
        families: [{ name: "Archivo", provider: "google", weights: [400, 500, 600, 700], styles: ["normal", "italic"] }],
        defaults: { subsets: ["latin", "latin-ext"] }
    },

    modules: [
        "@nuxt/eslint",
        // In a production build it only adds the test types `nuxt typecheck` needs; nothing reaches the output.
        "@nuxt/test-utils/module",
        "@pinia/nuxt",
        "@nuxt/image",
        "@nuxt/fonts",
        "@nuxtjs/i18n",
        "@nuxtjs/sitemap",
        "@nuxtjs/robots",
        "@sentry/nuxt/module"
    ],

    // English at /, Lithuanian under /lt with the translated paths in i18n/pages.ts. Links go through
    // <NuxtLinkLocale> or useLocalePath(), so a page path is written once, in English.
    i18n: {
        locales: SHOP_LOCALES.map((code) => ({ code, language: SHOP_LANGUAGES[code], name: SHOP_LANGUAGE_NAMES[code], file: `${code}.json` })),
        defaultLocale: DEFAULT_SHOP_LOCALE,
        strategy: "prefix_except_default",
        customRoutes: "config",
        pages: LOCALIZED_PAGES,
        // The URL decides the language, never the browser's: the module's detection would also remember any /lt page
        // opened, sending a shopper who followed one /lt link to /lt on every later visit. Only a language chosen
        // with the switcher is remembered (middleware/language-preference.global.ts).
        detectBrowserLanguage: false
    },

    sitemap: {
        sources: ["/api/__sitemap__/urls"],
        // Pages marked private or noindex in i18n/pages.ts, in both languages.
        exclude: [...NOINDEX_PATHS, ...PRIVATE_PATHS]
    },

    site: {
        // The shop's name and URL, for titles, structured data, the sitemap and Turnstile. Set at runtime with
        // NUXT_SITE_NAME and NUXT_PUBLIC_SITE_URL; read with useSiteConfig() and, on the server, getSiteConfig(event).
        name: "Medusa Commerce",
        // Production default. Staging and preview servers set NUXT_SITE_INDEXABLE=false at runtime, which
        // overrides this and makes robots.txt disallow everything and pages send noindex.
        indexable: true
    },

    robots: {
        // PRIVATE_PATHS already holds each page's translated /lt path; the module's own i18n expansion only
        // adds the prefix (giving /lt/account instead of /lt/paskyra), so it is off.
        autoI18n: false,
        disallow: PRIVATE_PATHS
    },

    // Every value is set at runtime by the NUXT_* variable of the same name (NUXT_MEDUSA_URL for medusaUrl,
    // NUXT_PUBLIC_MEDUSA_URL for public.medusaUrl), so the production image is built without them.
    runtimeConfig: {
        // Server-side Medusa URL; public.medusaUrl when empty.
        medusaUrl: "",
        turnstileSecretKey: "",
        // Comma-separated storefront hostnames Turnstile tokens must be issued on (NUXT_TURNSTILE_HOSTNAMES).
        // Empty means the host of the site URL. Never list localhost in production.
        turnstileHostnames: "",
        // Server-only secrets, set at runtime only (NUXT_STOREFRONT_PROXY_SECRET, NUXT_ORDER_ACCESS_SECRET)
        // so a local `nuxt build` never bakes them into .output.
        // Shared with the backend's STOREFRONT_PROXY_SECRET.
        storefrontProxySecret: "",
        // Encrypts the order-access cookie that lets guests see their own orders.
        orderAccessSecret: "",
        // Newsletter signups (server/api/subscribe.ts).
        mailchimpApiKey: "",
        mailchimpAudienceId: "",
        public: {
            // Google Analytics 4 measurement ID (NUXT_PUBLIC_GOOGLE_ANALYTICS_ID, G-XXXXXXXXXX); empty turns GA off.
            googleAnalyticsId: "",
            // NUXT_PUBLIC_SENTRY_*, for the browser and the server (sentry.server.config.ts).
            sentry: {
                dsn: "",
                environment: "",
                release: ""
            },
            medusaUrl: "",
            publishableKey: "",
            stripePublicKey: "",
            turnstileSiteKey: ""
        }
    },

    plugins: ["~/plugins/init-app"],

    vite: {
        plugins: [
            {
                name: "migrate-css-dev-sourcemap",
                enforce: "pre",
                config(config) {
                    // Nuxt 4.7 still supplies Vite's deprecated CSS sourcemap option.
                    const cssSourcemap = config.css?.devSourcemap
                    if (cssSourcemap === undefined) {return}

                    delete config.css?.devSourcemap
                    const dev = config.dev ?? {}
                    if (dev.sourcemap === undefined) {
                        dev.sourcemap = { css: cssSourcemap }
                    } else if (typeof dev.sourcemap === "object") {
                        dev.sourcemap.css ??= cssSourcemap
                    }
                    config.dev = dev
                }
            },
            tailwindcss()
        ],
        optimizeDeps: {
            include: ["@stripe/stripe-js"]
        }
    },

    // Source map upload at build time: SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT, from the environment or
    // .env.sentry-build-plugin. Without a token nothing is uploaded. Either way the maps are deleted from the build,
    // or anyone could download the original source.
    sentry: {
        org: process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
        sourcemaps: { delete: true }
    },

    sourcemap: {
        client: "hidden"
    }
})
