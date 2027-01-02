import { loadEnv, defineConfig } from "@medusajs/framework/utils";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

type WorkerMode = "shared" | "worker" | "server";

const normalizeEnv = (value?: string) => value?.trim().replace(/^['"“”]+|['"“”]+$/g, "") || undefined;

const workerMode =
    (process.env.WORKER_MODE as WorkerMode | undefined) || (process.env.MEDUSA_WORKER_MODE as WorkerMode | undefined) || "shared";

const backendBaseUrl = (normalizeEnv(process.env.MEDUSA_BACKEND_URL) || "http://localhost:9000").replace(/\/$/, "");

// Encrypted connections check the server's certificate. DATABASE_SSL_CA holds the provider's CA certificate (PEM, line
// breaks may be written as \n) when it isn't one Node already trusts.
const databaseCa = normalizeEnv(process.env.DATABASE_SSL_CA)?.replace(/\\n/g, "\n");

const databaseDriverOptions =
    process.env.DATABASE_SSL === "false"
        ? {
              ssl: false,
              sslmode: "disable",
          }
        : process.env.DATABASE_SSL === "true"
          ? {
                ssl: {
                    rejectUnauthorized: true,
                    ca: databaseCa,
                },
                sslmode: "require",
            }
          : undefined;

// Sessions and the event queue must not lose keys, so they stay apart from the cache, whose Redis drops keys to make room
// (deploy/hetzner/docker-compose.yml). One Redis is enough where only CACHE_REDIS_URL is set.
const durableRedisUrl = process.env.EVENTS_REDIS_URL || process.env.CACHE_REDIS_URL;

// A social sign-in is offered only once its keys are set: its provider refuses to start without them.
const socialAuthProviders = [
    {
        resolve: "@medusajs/medusa/auth-google",
        id: "google",
        options: {
            clientId: normalizeEnv(process.env.GOOGLE_CLIENT_ID),
            clientSecret: normalizeEnv(process.env.GOOGLE_CLIENT_SECRET),
            callbackUrl: normalizeEnv(process.env.GOOGLE_CALLBACK_URL),
        },
    },
    {
        resolve: "./src/modules/auth-facebook",
        id: "facebook",
        options: {
            clientId: normalizeEnv(process.env.FACEBOOK_CLIENT_ID),
            clientSecret: normalizeEnv(process.env.FACEBOOK_CLIENT_SECRET),
            callbackUrl: normalizeEnv(process.env.FACEBOOK_CALLBACK_URL), // frontend URL that later calls Medusa's /callback
        },
    },
].filter(({ options }) => options.clientId && options.clientSecret);

module.exports = defineConfig({
    projectConfig: {
        databaseUrl: process.env.DATABASE_URL,
        redisUrl: durableRedisUrl,
        workerMode,
        databaseDriverOptions,
        http: {
            storeCors: process.env.STORE_CORS!,
            adminCors: process.env.ADMIN_CORS!,
            authCors: process.env.AUTH_CORS!,
            jwtSecret: process.env.JWT_SECRET,
            cookieSecret: process.env.COOKIE_SECRET,
            // Admins log in by password only. Without this, a social sign-in could create an admin login if
            // Medusa's default ever changed.
            authMethodsPerActor: { user: ["emailpass"] },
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
                        // Medusa's local provider, with unguessable names for private files.
                        resolve: "./src/modules/file-local",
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
                    ...socialAuthProviders,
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
                redisUrl: durableRedisUrl,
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
                // Seconds a cached query lives. Social sign-ins in progress are kept in this cache too, for 20 minutes.
                // Its Redis makes room by dropping what expires soonest, so queries must be the shorter-lived ones.
                ttl: 600,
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
                            // Checks that calls to /hooks/payment/stripe_stripe come from Stripe. They place the order when a
                            // shopper paid but their browser never came back to do it. deploy.sh requires this in production.
                            webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || undefined,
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
