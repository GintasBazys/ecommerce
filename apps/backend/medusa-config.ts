import { loadEnv, defineConfig, Modules, ContainerRegistrationKeys } from "@medusajs/framework/utils";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

type WorkerMode = "shared" | "worker" | "server";

const normalizeEnv = (value?: string) => value?.trim().replace(/^['"“”]+|['"“”]+$/g, "") || undefined;

const workerMode =
    (process.env.WORKER_MODE as WorkerMode | undefined) ||
    (process.env.MEDUSA_WORKER_MODE as WorkerMode | undefined) ||
    "shared";

const backendBaseUrl = (normalizeEnv(process.env.MEDUSA_BACKEND_URL) || "http://localhost:9000").replace(/\/$/, "");
const s3FileUrl = normalizeEnv(process.env.S3_FILE_URL);
const s3Region = normalizeEnv(process.env.S3_REGION);
const s3Bucket = normalizeEnv(process.env.S3_BUCKET);
const s3AccessKeyId = normalizeEnv(process.env.S3_ACCESS_KEY_ID) || normalizeEnv(process.env.AWS_ACCESS_KEY_ID);
const s3SecretAccessKey = normalizeEnv(process.env.S3_SECRET_ACCESS_KEY) || normalizeEnv(process.env.AWS_SECRET_ACCESS_KEY);
const s3SessionToken = normalizeEnv(process.env.S3_SESSION_TOKEN) || normalizeEnv(process.env.AWS_SESSION_TOKEN);
const s3AuthenticationMethod = normalizeEnv(process.env.S3_AUTHENTICATION_METHOD) || "access-key";
const s3Prefix = normalizeEnv(process.env.S3_PREFIX);
const s3Endpoint = normalizeEnv(process.env.S3_ENDPOINT);
const usesS3IamRole = s3AuthenticationMethod === "s3-iam-role";
const hasS3AccessKeys = Boolean(s3AccessKeyId && s3SecretAccessKey);
const missingS3Vars = [
    !s3FileUrl ? "S3_FILE_URL" : null,
    !s3Region ? "S3_REGION" : null,
    !s3Bucket ? "S3_BUCKET" : null,
    !usesS3IamRole && !hasS3AccessKeys ? "S3_ACCESS_KEY_ID/S3_SECRET_ACCESS_KEY or AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY" : null,
].filter(Boolean);
const isS3Configured = Boolean(
    s3FileUrl &&
        s3Region &&
        s3Bucket &&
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
              resolve: "@medusajs/medusa/file-s3",
              id: "s3",
              options: {
                  file_url: s3FileUrl!,
                  access_key_id: s3AccessKeyId,
                  secret_access_key: s3SecretAccessKey,
                  session_token: s3SessionToken,
                  authentication_method: s3AuthenticationMethod,
                  region: s3Region!,
                  bucket: s3Bucket!,
                  prefix: s3Prefix,
                  endpoint: s3Endpoint,
                  additional_client_config:
                      normalizeEnv(process.env.S3_FORCE_PATH_STYLE) === "true"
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
