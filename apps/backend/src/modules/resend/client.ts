import type { Logger } from "@medusajs/framework/types"
import type { CreateEmailOptions, ErrorResponse, Resend } from "resend"

/**
 * How long an email can be tried again with the same key. Resend forgets keys after 24 hours; after that, an email it
 * accepted without us hearing would go out twice.
 */
export const IDEMPOTENCY_SAFE_WINDOW_MS = 23 * 60 * 60 * 1000

// Waits between attempts. Longer outages are left to the retry job (src/jobs/retry-failed-emails.ts), since a
// subscriber that waits here holds up the events behind it.
const RETRY_DELAYS_MS = [1000, 2000, 4000]

// Refusals that go away on their own. Quota errors are also 429, but last until the next day or month.
const TRANSIENT_ERRORS: ErrorResponse["name"][] = ["rate_limit_exceeded", "concurrent_idempotent_requests"]

/** Resend did not confirm that it accepted the email. */
export class ResendError extends Error {
  /** Worth trying again shortly: no answer, a server error or a refusal that passes on its own. */
  readonly transient: boolean
  /**
   * The email certainly was not sent. After no answer, a server error or a conflict with another request using the
   * same key, it may have been.
   */
  readonly refused: boolean

  constructor(error: ErrorResponse | null) {
    super(`Resend did not accept the email (${error ? `${error.name}: ${error.message}` : "no email id in the answer"})`)
    this.name = "ResendError"
    const status = error?.statusCode ?? null
    this.transient = Boolean(error) && (status === null || status >= 500 || TRANSIENT_ERRORS.includes(error!.name))
    this.refused = status !== null && status >= 400 && status < 500 && status !== 409
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Sends an email once and returns Resend's id for it, or throws a ResendError. Resend sends one email per idempotency
 * key within 24 hours, so the same email can be tried again with the same key.
 */
export async function sendEmail(client: Resend, email: CreateEmailOptions, idempotencyKey: string): Promise<string> {
  const { data, error } = await client.emails.send(email, { idempotencyKey })
  if (error || !data?.id) {
    throw new ResendError(error)
  }
  return data.id
}

/** Like sendEmail, trying again a few times after errors that pass on their own. */
export async function sendEmailWithRetries(client: Resend, email: CreateEmailOptions, idempotencyKey: string, logger: Pick<Logger, "warn">): Promise<string> {
  for (const delay of RETRY_DELAYS_MS) {
    try {
      return await sendEmail(client, email, idempotencyKey)
    } catch (error) {
      if (!(error instanceof ResendError) || !error.transient) {
        throw error
      }
      logger.warn(`${error.message}. Trying again in ${delay / 1000} s`)
      await wait(delay)
    }
  }
  return await sendEmail(client, email, idempotencyKey)
}
