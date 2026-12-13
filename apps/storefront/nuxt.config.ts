import tailwindcss from "@tailwindcss/vite"

import { assertRouteRulesSupportCsp } from "./server/utils/csp-route-rules"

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
const privateRobotsPaths = ["/account", "/account/**", "/cart", "/checkout", "/order-completed", "/register/**", "/signin"]
// Pages whose own head sets noindex but robots.txt allows, kept out of the sitemap. Paths disallowed above are
// left out of the sitemap already. Keep this in step when a page adds a robots noindex meta.
const noindexSitemapPaths = ["/register", "/register/**", "/reset-password", "/search", "/signin"]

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
        "@nuxtjs/sitemap",
        "@nuxtjs/robots",
        "@sentry/nuxt/module"
    ],

    sitemap: {
        sources: ["/api/__sitemap__/urls"],
        exclude: noindexSitemapPaths
    },

    site: {
        url: process.env.NUXT_PUBLIC_SITE_URL || process.env.SITE_URL || "",
        name: process.env.SITE_NAME || "Medusa Commerce",
        indexable: true
    },

    robots: {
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
        // Content-Security-Policy of server-rendered pages (server/plugins/csp.ts). Report-only until
        // reports are clean; NUXT_CSP_REPORT_ONLY=false enforces it. NUXT_CSP_REPORT_URI overrides where
        // violation reports go, which is Sentry's security endpoint for the public DSN by default.
        csp: {
            reportOnly: true,
            reportUri: ""
        },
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
    },

    hooks: {
        // The first hook that sees the final route rules, including those Nuxt and modules add while
        // Nitro starts. Fails the build on rules the per-request CSP nonce cannot support.
        "nitro:build:before"(nitro) {
            assertRouteRulesSupportCsp(nitro.options.routeRules)
        }
    },

    // The storefront used to serve Lithuanian pages under /lt with translated slugs; send those URLs home.
    routeRules: {
        "/lt": { redirect: { to: "/", statusCode: 301 } },
        "/lt/**": { redirect: { to: "/", statusCode: 301 } }
    }
})
