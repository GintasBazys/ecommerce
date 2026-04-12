import { loadEnv, defineConfig, Modules, ContainerRegistrationKeys } from "@medusajs/framework/utils";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

type WorkerMode = "shared" | "worker" | "server";

const workerMode =
    (process.env.WORKER_MODE as WorkerMode | undefined) ||
    (process.env.MEDUSA_WORKER_MODE as WorkerMode | undefined) ||
    "shared";

const backendBaseUrl = (process.env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/$/, "");
const usesS3IamRole = process.env.S3_AUTHENTICATION_METHOD === "s3-iam-role";
const hasS3AccessKeys = Boolean(process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY);
const missingS3Vars = [
    !process.env.S3_FILE_URL ? "S3_FILE_URL" : null,
    !process.env.S3_REGION ? "S3_REGION" : null,
    !process.env.S3_BUCKET ? "S3_BUCKET" : null,
    !usesS3IamRole && !hasS3AccessKeys ? "S3_ACCESS_KEY_ID/S3_SECRET_ACCESS_KEY" : null,
].filter(Boolean);
const isS3Configured = Boolean(
    process.env.S3_FILE_URL &&
        process.env.S3_REGION &&
        process.env.S3_BUCKET &&
        (usesS3IamRole || hasS3AccessKeys)
);

if (!isS3Configured && process.env.NODE_ENV === "production") {
    console.warn(
        `S3 file storage is disabled. Falling back to local storage. Missing configuration: ${missingS3Vars.join(", ")}`
    );
}

// Production platforms with ephemeral filesystems make local uploads unsafe.
const fileProviders = isS3Configured
    ? [
          {
              resolve: "@medusajs/file-s3",
              id: "s3",
              options: {
                  file_url: process.env.S3_FILE_URL!,
                  access_key_id: process.env.S3_ACCESS_KEY_ID,
                  secret_access_key: process.env.S3_SECRET_ACCESS_KEY,
                  session_token: process.env.S3_SESSION_TOKEN,
                  authentication_method: process.env.S3_AUTHENTICATION_METHOD,
                  region: process.env.S3_REGION!,
                  bucket: process.env.S3_BUCKET!,
                  prefix: process.env.S3_PREFIX,
                  endpoint: process.env.S3_ENDPOINT,
                  additional_client_config:
                      process.env.S3_FORCE_PATH_STYLE === "true"
                          ? { forcePathStyle: true }
                          : undefined,
              },
          },
      ]
    : [
          {
              resolve: "@medusajs/medusa/file-local",
              id: "local",
              options: {
                  backend_url: `${backendBaseUrl}/static`,
              },
          },
      ];

const databaseDriverOptions = process.env.DATABASE_SSL === "false"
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
            jwtSecret: process.env.JWT_SECRET || "supersecret",
            cookieSecret: process.env.COOKIE_SECRET || "supersecret",
        },
    },
    modules: [
        {
            resolve: "@medusajs/medusa/file",
            options: {
                providers: fileProviders,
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
                        resolve: "./src/modules/auth-facebook",          // <= path to the files above
                        dependencies: [Modules.CACHE, ContainerRegistrationKeys.LOGGER],
                        id: "facebook",
                        options: {
                          clientId: process.env.FACEBOOK_CLIENT_ID,
                          clientSecret: process.env.FACEBOOK_CLIENT_SECRET,
                          callbackUrl: process.env.FACEBOOK_CALLBACK_URL, // frontend URL that later calls Medusa's /callback
                          scopes: ["email", "public_profile"],            // optional; defaults to these                    // optional override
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
        { resolve: "@medusajs/index", options: {} },
        {
            resolve: "./src/modules/product-review",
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
                        }
                    }
                ],
            },
        },
        {
            resolve: "@medusajs/translation",
        },
        {
            resolve: "./src/modules/product-media",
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
                allowedHosts: [
                    "localhost",
                    ".localhost",
                    "127.0.0.1",
                ],
                hmr: {
                    host: process.env.MEDUSA_ADMIN_HMR_HOST || "localhost",
                    port: 5173,
                    clientPort: Number(process.env.MEDUSA_ADMIN_HMR_CLIENT_PORT || 5173),
                },
            },
        }),
    },
});
