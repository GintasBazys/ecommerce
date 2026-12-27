import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils"
import { Logger, ProviderSendNotificationDTO, ProviderSendNotificationResultsDTO } from "@medusajs/framework/types"
import { randomUUID } from "node:crypto"
import { CreateEmailOptions, Resend } from "resend"
import { Templates } from "../../lib/email"
import type { BackInStockEmailProps } from "../../lib/email-props"
import { sendEmail, sendEmailWithRetries } from "./client"
import { emails, isTemplate, type RenderedEmail, renderEmail } from "./templates"

type ResendOptions = {
  api_key: string
  from: string
  // Where customer replies go (SUPPORT_EMAIL); replies go to `from` when unset.
  reply_to?: string
}

type InjectedDependencies = {
  logger: Logger
}

class ResendNotificationProviderService extends AbstractNotificationProviderService {
  static identifier = "notification-resend"
  private resendClient: Resend
  private options: ResendOptions
  private logger: Logger

  constructor({ logger }: InjectedDependencies, options: ResendOptions) {
    super()
    this.resendClient = new Resend(options.api_key)
    this.options = options
    this.logger = logger
  }

  static validateOptions(options: Record<string, unknown>) {
    if (!options.api_key) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Option `api_key` is required in the provider's options.")
    }
    if (!options.from) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Option `from` is required in the provider's options.")
    }
  }

  private emailOptions(to: string, content: RenderedEmail): CreateEmailOptions {
    return { from: this.options.from, to: [to], ...(this.options.reply_to ? { replyTo: this.options.reply_to } : {}), ...content }
  }

  /**
   * Throws when Resend doesn't accept the email, so Medusa records the notification as failed and it is tried again
   * later (src/jobs/retry-failed-emails.ts).
   */
  async send(notification: ProviderSendNotificationDTO): Promise<ProviderSendNotificationResultsDTO> {
    // An unknown template fails the notification instead of sending an empty email.
    if (!isTemplate(notification.template)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Unknown email template "${notification.template}". Valid templates: ${Object.keys(emails).join(", ")}`
      )
    }
    // Notification data is untyped; the sender built it with the template's props (src/lib/email-query.ts).
    const content = await renderEmail(notification.template, notification.data as never)
    const attachments = notification.attachments?.map((attachment) => ({
      filename: attachment.filename,
      content: attachment.content,
      contentType: attachment.content_type,
      disposition: attachment.disposition,
    }))

    // Medusa passes the whole notification, but its type leaves the key out. Without one, a key of this send's own
    // still makes its retries safe.
    const idempotencyKey = (notification as { idempotency_key?: string | null }).idempotency_key || randomUUID()

    try {
      return { id: await sendEmailWithRetries(this.resendClient, { ...this.emailOptions(notification.to, content), attachments }, idempotencyKey, this.logger) }
    } catch (error) {
      this.logger.error(`Failed to send the ${notification.template} email: ${error instanceof Error ? error.message : String(error)}`)
      throw error
    }
  }

  // One attempt: the restock job has its own retries. Throws a ResendError when the email isn't accepted, which says
  // whether it may have been sent anyway.
  async sendRestock(to: string, data: BackInStockEmailProps, idempotencyKey: string): Promise<string> {
    const content = await renderEmail(Templates.BACK_IN_STOCK, data)
    return await sendEmail(this.resendClient, this.emailOptions(to, content), idempotencyKey)
  }
}

export default ResendNotificationProviderService
