import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils"
import { Logger, ProviderSendNotificationDTO, ProviderSendNotificationResultsDTO } from "@medusajs/framework/types"
import { CreateEmailOptions, Resend } from "resend"
import { Templates } from "../../lib/email"
import type { BackInStockEmailProps } from "../../lib/email-props"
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

    const { data, error } = await this.resendClient.emails.send({ ...this.emailOptions(notification.to, content), attachments })

    if (error || !data) {
      this.logger.error(`Failed to send the ${notification.template} email${error ? `: ${error.message}` : ""}`)
      return {}
    }

    return { id: data.id }
  }

  // This path returns only verified provider acceptance and uses a stable Resend key.
  async sendRestock(to: string, data: BackInStockEmailProps, idempotencyKey: string): Promise<string> {
    const content = await renderEmail(Templates.BACK_IN_STOCK, data)
    const { data: result, error } = await this.resendClient.emails.send(this.emailOptions(to, content), { idempotencyKey })
    if (error || !result?.id) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Restock email was not confirmed by Resend")
    return result.id
  }
}

export default ResendNotificationProviderService
