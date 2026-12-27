import type { ErrorEvent, ExhaustiveDataCollection, NodeOptions } from "@sentry/node"
import type { Logger, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, isErrorLike } from "@medusajs/framework/utils"

// Error reporting to Sentry, started by instrumentation.ts when SENTRY_DSN is set.

type SentryClient = Pick<typeof import("@sentry/node"), "captureException" | "captureMessage">

const EMAIL = /[^\s"'<>(),;:=]+@[^\s"'<>(),;:=]+\.[^\s"'<>(),;:=]+/g
// MikroORM puts the whole statement, with its values, in front of the database's own message:
// "insert into "order_address" (...) values ('Jonas', 'Gedimino pr. 1') - duplicate key value ...".
// "update" and "with" are ordinary words too, so those need the "set" or "as" that SQL requires after them.
const SQL_STATEMENT = /\b(?:insert into|delete from|select|update\s[\s\S]*?\sset|with\s[\s\S]*?\sas)\s[\s\S]*\s-\s/i
// Postgres repeats the values in its detail: "Failing row contains (cus_1, Jonas, ...)" and "Key (phone)=(+370...)".
const FAILING_ROW = /(Failing row contains )\([\s\S]*\)/i
const KEY_VALUES = /(Key \([^)]*\)=)\([\s\S]*?\)(?= (?:already exists|is not present|is still referenced|conflicts)|$)/gi

/** Removes what an error message can say about a customer: SQL values and email addresses. */
export const scrubMessage = (message: string) =>
  message
    .replace(FAILING_ROW, "$1([values])")
    .replace(KEY_VALUES, "$1([values])")
    .replace(SQL_STATEMENT, "[query] - ")
    .replace(EMAIL, "[email]")

/** Sentry's `beforeSend`: scrubs every text that comes from an error or a log line. */
export const scrubEvent = (event: ErrorEvent): ErrorEvent => {
  if (event.message) {
    event.message = scrubMessage(event.message)
  }
  // An error's causes are listed here too.
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) {
      exception.value = scrubMessage(exception.value)
    }
  }
  // Only our own log line is kept. For a thrown object that is not an Error (an unhandled rejection can be one of
  // Medusa's, see asError) Sentry adds the whole object here, with the SQL and the values in several of its fields.
  const log = event.extra?.log
  event.extra = typeof log === "string" ? { log: scrubMessage(log) } : undefined
  return event
}

export const sentryOptions = (dsn: string): NodeOptions => ({
  dsn,
  // Sentry collects all of these by default, and requests and queries carry sessions, emails and addresses. The type
  // makes the type-check fail when an SDK update adds a category, so that each one is decided here.
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: false, response: false },
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    // Lines of our own source code around each stack frame: Sentry's default.
    frameContextLines: 5,
  } satisfies ExhaustiveDataCollection,
  // Breadcrumbs repeat log lines and outgoing URLs, which would need the same scrubbing.
  maxBreadcrumbs: 0,
  // Errors only: no log lines and, with no sample rate, no traces.
  beforeSendLog: () => null,
  beforeSend: scrubEvent,
})

/** A failed workflow throws a plain copy of the step's error. Sentry and the logger read real errors only. */
export const asError = (value: unknown): Error => {
  if (value instanceof Error) {
    return value
  }
  if (!isErrorLike(value)) {
    return new Error(String(value))
  }
  const { message, name, stack, cause } = value as Error & { cause?: unknown }
  return Object.assign(new Error(message), { name, stack, cause: cause && asError(cause) })
}

/** Runs `action`, whose failure must not stop its caller: it is logged as `failure`, and the result is undefined. */
export async function attempt<T>(container: MedusaContainer, failure: string, action: () => Promise<T>): Promise<T | undefined> {
  try {
    return await action()
  } catch (error) {
    container.resolve(ContainerRegistrationKeys.LOGGER).error(failure, asError(error))
    return undefined
  }
}

/**
 * Reports what Medusa logs as an error. Failed requests (5xx), scheduled jobs and our own caught errors all end in
 * `logger.error`; a failed subscriber is logged with `logger.warn(error)`, so warnings count when they are errors.
 * Client errors (4xx) are logged as info and stay out.
 */
export const reportLoggedErrors = (logger: Logger, sentry: SentryClient) => {
  const logError = logger.error.bind(logger)
  const logWarning = logger.warn.bind(logger)

  logger.error = (messageOrError: string | Error, error?: Error) => {
    logError(messageOrError, error)

    if (typeof messageOrError !== "string") {
      sentry.captureException(asError(messageOrError))
    } else if (error) {
      sentry.captureException(asError(error), { extra: { log: messageOrError } })
    } else {
      sentry.captureMessage(messageOrError, "error")
    }
  }

  logger.warn = (message: string | Error) => {
    logWarning(message as string)

    if (isErrorLike(message)) {
      sentry.captureException(asError(message))
    }
  }
}
