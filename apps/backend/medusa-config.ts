import { loadEnv, defineConfig, Modules, ContainerRegistrationKeys } from "@medusajs/framework/utils";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

type WorkerMode = "shared" | "worker" | "server";

const normalizeEnv = (value?: string) => value?.trim().replace(/^['"“”]+|['"“”]+$/g, "") || undefined;

const workerMode =
    (process.env.WORKER_MODE as WorkerMode | undefined) || (process.env.MEDUSA_WORKER_MODE as WorkerMode | undefined) || "shared";

const backendBaseUrl = (normalizeEnv(process.env.MEDUSA_BACKEND_URL) || "http://localhost:9000").replace(/\/$/, "");

const databaseDriverOptions =
    process.env.DATABASE_SSL === "false"
        ? {
              ssl: false,
              sslmode: "disable",
          }
        : process.env.DATABASE_SSL === "true"
          ? {
                ssl: {
                    rejectUnauthorized: false,
                },
                sslmode: "require",
            }
          : undefined;

module.exports = defineConfig({
    projectConfig: {
        databaseUrl: process.env.DATABASE_URL,
        redisUrl: process.env.CACHE_REDIS_URL,
        workerMode,
        databaseDriverOptions,
        http: {
            storeCors: process.env.STORE_CORS!,
            adminCors: process.env.ADMIN_CORS!,
            authCors: process.env.AUTH_CORS!,
            jwtSecret: process.env.JWT_SECRET,
            cookieSecret: process.env.COOKIE_SECRET,
        },
        sessionOptions: {
            ttl: 7 * 24 * 60 * 60 * 1000, // 7 days
        },
    },
    plugins: [
        // Gift cards (a card per unit bought of an is_giftcard product, created when the order is placed)
        // and customer store credit, both applied to carts as credit lines.
        {
            resolve: "@medusajs/loyalty-plugin",
            options: {},
        },
    ],
    modules: [
        {
            resolve: "@medusajs/medusa/file",
            options: {
                // Uploads are written to ./static and served at <backend URL>/static. In production that
                // directory is persistent storage: the Hetzner Storage Box mount.
                providers: [
                    {
                        resolve: "@medusajs/medusa/file-local",
                        id: "local",
                        options: {
                            backend_url: `${backendBaseUrl}/static`,
                        },
                    },
                ],
            },
        },
        {
            resolve: "@medusajs/medusa/auth",
            options: {
                providers: [
                    {
                        resolve: "@medusajs/medusa/auth-emailpass",
                        id: "emailpass",
                    },
                    {
                        resolve: "@medusajs/medusa/auth-google",
                        dependencies: [Modules.CACHE, ContainerRegistrationKeys.LOGGER],
                        id: "google",
                        options: {
                            clientId: process.env.GOOGLE_CLIENT_ID,
                            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
                            callbackUrl: process.env.GOOGLE_CALLBACK_URL,
                        },
                    },
                    {
                        resolve: "./src/modules/auth-facebook", // <= path to the files above
                        dependencies: [Modules.CACHE, ContainerRegistrationKeys.LOGGER],
                        id: "facebook",
                        options: {
                            clientId: process.env.FACEBOOK_CLIENT_ID,
                            clientSecret: process.env.FACEBOOK_CLIENT_SECRET,
                            callbackUrl: process.env.FACEBOOK_CALLBACK_URL, // frontend URL that later calls Medusa's /callback
                            scopes: ["email", "public_profile"], // optional; defaults to these                    // optional override
                        },
                    },
                ],
            },
        },
        {
            resolve: "@medusajs/medusa/notification",
            options: {
                providers: [
                    {
                        resolve: "./src/modules/resend",
                        id: "resend",
                        options: {
                            channels: ["email"],
                            api_key: process.env.RESEND_API_KEY,
                            from: process.env.RESEND_FROM_EMAIL,
                            reply_to: process.env.SUPPORT_EMAIL || undefined,
                        },
                    },
                    // Admin notification feed. Core workflows such as product import and export post their
                    // results to the "feed" channel and fail when no provider handles it.
                    {
                        resolve: "@medusajs/medusa/notification-local",
                        id: "local",
                        options: {
                            channels: ["feed"],
                        },
                    },
                ],
            },
        },
        {
            resolve: "@medusajs/medusa/event-bus-redis",
            options: {
                redisUrl: process.env.EVENTS_REDIS_URL || process.env.CACHE_REDIS_URL,
                jobOptions: {
                    removeOnComplete: {
                        age: 3600,
                        count: 1000,
                    },
                    removeOnFail: {
                        age: 3600,
                        count: 1000,
                    },
                },
            },
        },
        {
            resolve: "@medusajs/medusa/caching",
            options: {
                providers: [
                    {
                        id: "caching-redis",
                        resolve: "@medusajs/caching-redis",
                        options: {
                            redisUrl: process.env.CACHE_REDIS_URL,
                        },
                    },
                ],
            },
        },
        {
            resolve: "@medusajs/medusa/payment",
            options: {
                providers: [
                    {
                        resolve: "@medusajs/medusa/payment-stripe",
                        id: "stripe",
                        options: {
                            apiKey: process.env.STRIPE_API_KEY,
                            capture: true,
                        },
                    },
                ],
            },
        },
        {
            resolve: "./src/modules/product-review",
        },
        {
            resolve: "./src/modules/blog",
        },
        {
            resolve: "./src/modules/invoice-generator",
        },
        {
            resolve: "./src/modules/announcement-bar",
        },
        {
            resolve: "./src/modules/wishlist",
        },
        {
            resolve: "./src/modules/restock",
        },
        {
            resolve: "@medusajs/medusa/analytics",
            options: {
                providers: [
                    {
                        resolve: "@medusajs/analytics-posthog",
                        options: {
                            posthogEventsKey: process.env.POSTHOG_API_KEY,
                            posthogHost: process.env.POSTHOG_HOST,
                        },
                    },
                ],
            },
        },
        {
            resolve: "@medusajs/translation",
        },
        {
            resolve: "./src/modules/product-media",
        },
        {
            resolve: "./src/modules/home-content",
        },
        {
            resolve: "./src/modules/localized-handle",
        },
    ],
    featureFlags: {
        caching: true,
        translation: true,
    },
    admin: {
        vite: () => ({
            server: {
                host: "0.0.0.0",
                allowedHosts: ["localhost", ".localhost", "127.0.0.1"],
            },
        }),
    },
});
