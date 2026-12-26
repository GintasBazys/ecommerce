import { logger } from "@medusajs/framework/logger"

import { reportLoggedErrors, sentryOptions } from "./src/lib/error-reporting"

// Medusa calls this once when the server starts. Errors go to Sentry when SENTRY_DSN is set; without it the SDK is
// not even loaded. Sentry reads SENTRY_ENVIRONMENT and SENTRY_RELEASE itself.
export async function register() {
  const dsn = process.env.SENTRY_DSN?.trim()
  if (!dsn) {
    return
  }

  try {
    const sentry = await import("@sentry/node")
    sentry.init(sentryOptions(dsn))
    reportLoggedErrors(logger, sentry)
  } catch (error) {
    // Medusa does not wait for this function, so a rejection would go unhandled.
    logger.error("Error reporting could not start", error as Error)
  }
}
