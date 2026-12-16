import tailwindcss from "@tailwindcss/vite"

import { LOCALIZED_PAGES, withLithuanianPaths } from "./i18n/pages"

// Hosts @nuxt/image may optimize. IMAGE_DOMAINS (comma separated, set at build time) adds the
// production backend or file storage host.
const imageDomains = [
    "medusa-public-images.s3.eu-west-1.amazonaws.com",
    "api.medusa-commerce.de",
    "cdn.visa.com",
    "localhost",
    ...(process.env.IMAGE_DOMAINS || "")
        .split(",")
        .map((domain) => domain.trim())
        .filter(Boolean)
]
const posthogPublicKey = process.env.NUXT_PUBLIC_POSTHOG_PUBLIC_KEY || process.env.NUXT_PUBLIC_POSTHOG_PROJECT_TOKEN || ""
const posthogHost = process.env.NUXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com"
const privateRobotsPaths = withLithuanianPaths(["/account", "/account/**", "/cart", "/checkout", "/order-completed", "/register/**", "/signin"])
// Pages whose own head sets noindex but robots.txt allows, kept out of the sitemap together with the paths
// disallowed above. Keep this in step when a page adds a robots noindex meta.
const noindexSitemapPaths = withLithuanianPaths(["/register", "/register/**", "/reset-password", "/search", "/signin"])

export default defineNuxtConfig({
    compatibilityDate: "2025-07-15",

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
        compressPublicAssets: { brotli: true, gzip: true }
    },

    app: {
        head: {
            charset: "utf-8",
            viewport: "width=device-width, initial-scale=1",
            title: "Medusa Commerce",
            htmlAttrs: {
                lang: "en"
            },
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
        locales: [
            { code: "en", language: "en-US", name: "English", file: "en.json" },
            { code: "lt", language: "lt-LT", name: "Lietuvių", file: "lt.json" }
        ],
        defaultLocale: "en",
        strategy: "prefix_except_default",
        customRoutes: "config",
        pages: LOCALIZED_PAGES,
        // A first visit to the home page follows the browser language once; the choice is kept in a cookie and
        // every other URL keeps its own language, so links and search engines always get the page they asked for.
        detectBrowserLanguage: {
            useCookie: true,
            cookieKey: "i18n_redirected",
            redirectOn: "root"
        }
    },

    sitemap: {
        sources: ["/api/__sitemap__/urls"],
        exclude: [...noindexSitemapPaths, ...privateRobotsPaths]
    },

    site: {
        url: process.env.NUXT_PUBLIC_SITE_URL || process.env.SITE_URL || "",
        name: process.env.SITE_NAME || "Medusa Commerce",
        // Production default. Staging and preview servers set NUXT_SITE_INDEXABLE=false at runtime, which
        // overrides this and makes robots.txt disallow everything and pages send noindex.
        indexable: true
    },

    robots: {
        // The /lt forms come from withLithuanianPaths with the translated segments; the module's own i18n
        // expansion only adds the prefix (giving /lt/account/** instead of /lt/paskyra/**), so it is off.
        autoI18n: false,
        disallow: privateRobotsPaths
    },

    runtimeConfig: {
        medusaUrl: process.env.NUXT_MEDUSA_URL || process.env.MEDUSA_URL,
        turnstileSecretKey: process.env.NUXT_TURNSTILE_SECRET_KEY || process.env.TURNSTILE_SECRET_KEY,
        // Comma-separated storefront hostnames Turnstile tokens must be issued on (NUXT_TURNSTILE_HOSTNAMES).
        // Empty means the host of the site URL. Never list localhost in production.
        turnstileHostnames: "",
        // Server-only secrets, set at runtime only (NUXT_STOREFRONT_PROXY_SECRET, NUXT_ORDER_ACCESS_SECRET)
        // so a local `nuxt build` never bakes them into .output.
        // Shared with the backend's STOREFRONT_PROXY_SECRET.
        storefrontProxySecret: "",
        // Encrypts the order-access cookie that lets guests see their own orders.
        orderAccessSecret: "",
        public: {
            posthog: {
                publicKey: posthogPublicKey,
                host: posthogHost,
                captureExceptions: true
            },
            sentry: {
                dsn: process.env.NUXT_PUBLIC_SENTRY_DSN || ""
            },
            MEDUSA_URL: process.env.NUXT_PUBLIC_MEDUSA_URL || process.env.MEDUSA_URL,
            PUBLISHABLE_KEY: process.env.NUXT_PUBLIC_PUBLISHABLE_KEY || process.env.PUBLISHABLE_KEY,
            STRIPE_PUBLIC_KEY: process.env.NUXT_PUBLIC_STRIPE_PUBLIC_KEY || process.env.STRIPE_PUBLIC_KEY,
            TURNSTILE_SITE_KEY: process.env.NUXT_PUBLIC_TURNSTILE_SITE_KEY || process.env.TURNSTILE_SITE_KEY,
            SITE_NAME: process.env.SITE_NAME || "Medusa Commerce",
            SITE_URL: process.env.NUXT_PUBLIC_SITE_URL || process.env.SITE_URL || ""
        },
        secret: {
            mailchimpApiKey: process.env.MAILCHIMP_API_KEY,
            mailchimpAudienceId: process.env.MAILCHIMP_AUDIENCE_ID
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

    sentry: {
        org: "medusa-test",
        project: "javascript-nuxt"
    },

    sourcemap: {
        client: "hidden"
    }
})
