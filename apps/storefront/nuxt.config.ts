import tailwindcss from "@tailwindcss/vite"

import { NON_DEFAULT_LOCALES, localizeRoutePatternPath } from "./shared/route-slugs"

const imageDomains = ["medusa-public-images.s3.eu-west-1.amazonaws.com", "api.medusa-commerce.de", "cdn.visa.com", "localhost"]
const posthogPublicKey = process.env.NUXT_PUBLIC_POSTHOG_PUBLIC_KEY || process.env.NUXT_PUBLIC_POSTHOG_PROJECT_TOKEN || ""
const posthogHost = process.env.NUXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com"
const privateRobotsPaths = ["/account", "/account/**", "/cart", "/checkout", "/order-completed", "/register/**", "/signin"] as const
// Pages whose own head sets noindex but robots.txt allows, kept out of the sitemap. Paths disallowed above are
// left out of the sitemap already. Keep this in step when a page adds a robots noindex meta.
const noindexSitemapPaths = ["/register", "/register/**", "/reset-password", "/search", "/signin"] as const
type NonDefaultLocale = (typeof NON_DEFAULT_LOCALES)[number]

type NuxtPageRoute = {
    name?: string
    path: string
    file?: string
    children?: NuxtPageRoute[]
}

function localizeConfigPath(path: string, locale: NonDefaultLocale): string {
    return localizeRoutePatternPath(path, locale)
}

function cloneLocalizedRoutes(pages: NuxtPageRoute[], locale: NonDefaultLocale): NuxtPageRoute[] {
    return pages
        .filter((page) => !page.path.startsWith(`/${locale}`))
        .map((page) => ({
            ...page,
            name: page.name ? `${locale}-${page.name}` : undefined,
            path: localizeConfigPath(page.path, locale),
            children: page.children ? cloneLocalizedRoutes(page.children, locale) : undefined
        }))
}

function withLocalizedConfigPaths(paths: readonly string[]): string[] {
    return paths.flatMap((path) => [path, ...NON_DEFAULT_LOCALES.map((locale) => localizeConfigPath(path, locale))])
}

export default defineNuxtConfig({
    compatibilityDate: "2025-07-15",

    experimental: {
        componentIslands: true
    },

    features: {
        inlineStyles: true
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

    modules: [
        "@nuxt/eslint",
        "@nuxt/test-utils/module",
        "@pinia/nuxt",
        "@nuxt/image",
        "@nuxtjs/sitemap",
        "@nuxtjs/robots",
        "@sentry/nuxt/module"
    ],

    sitemap: {
        sources: ["/api/__sitemap__/urls"],
        exclude: withLocalizedConfigPaths(noindexSitemapPaths)
    },

    site: {
        url: process.env.NUXT_PUBLIC_SITE_URL || process.env.SITE_URL || "",
        name: process.env.SITE_NAME || "Medusa Commerce",
        indexable: true
    },

    robots: {
        disallow: withLocalizedConfigPaths(privateRobotsPaths)
    },

    runtimeConfig: {
        medusaUrl: process.env.NUXT_MEDUSA_URL || process.env.MEDUSA_URL,
        turnstileSecretKey: process.env.NUXT_TURNSTILE_SECRET_KEY || process.env.TURNSTILE_SECRET_KEY,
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
        "pages:extend"(pages) {
            const basePages = [...pages] as NuxtPageRoute[]

            for (const locale of NON_DEFAULT_LOCALES) {
                pages.push(...cloneLocalizedRoutes(basePages, locale))
            }
        }
    }
})
