import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils"
import { Logger, ProviderSendNotificationDTO, ProviderSendNotificationResultsDTO } from "@medusajs/framework/types"
import { CreateEmailOptions, Resend } from "resend"
import { type BackInStockEmailProps, isTemplate, type Template, Templates } from "../../lib/email"
import { renderEmail } from "./templates"

export { Templates }

type ResendOptions = {
  api_key: string
  from: string
  // Where customer replies go (SUPPORT_EMAIL); replies go to `from` when unset.
  reply_to?: string
  // Raw HTML overrides of a template, keyed by template id.
  html_templates?: Record<string, { subject?: string; content: string }>
}

type InjectedDependencies = {
  logger: Logger
}

type NotificationAttachment = {
  content?: Buffer | Uint8Array | number[] | string
  filename?: string
  content_type?: string
  disposition?: string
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

  // Throws for a template id the provider doesn't know, so the notification is recorded as failed
  // instead of sending an empty email.
  private async buildContent(template: string, data: unknown): Promise<{ subject: string; html: string; text?: string }> {
    if (!isTemplate(template)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Unknown email template "${template}". Valid templates: ${Object.values(Templates).join(", ")}`
      )
    }
    const rendered = await renderEmail(template, data)
    const override = this.options.html_templates?.[template]
    if (override) {
      return { subject: override.subject || rendered.subject, html: override.content }
    }
    return rendered
  }

  async send(notification: ProviderSendNotificationDTO): Promise<ProviderSendNotificationResultsDTO> {
    const content = await this.buildContent(notification.template, notification.data)
    const attachments = (notification as ProviderSendNotificationDTO & { attachments?: NotificationAttachment[] }).attachments?.map(
      (attachment) => ({
        filename: attachment.filename,
        content: Array.isArray(attachment.content) ? Buffer.from(attachment.content) : attachment.content,
        contentType: attachment.content_type,
        disposition: attachment.disposition,
      })
    )

    const emailOptions: CreateEmailOptions = {
      from: this.options.from,
      to: [notification.to],
      ...(this.options.reply_to ? { replyTo: this.options.reply_to } : {}),
      ...content,
      attachments,
    }

    const { data, error } = await this.resendClient.emails.send(emailOptions)

    if (error || !data) {
      this.logger.error(`Failed to send the ${notification.template} email${error ? `: ${error.message}` : ""}`)
      return {}
    }

    return { id: data.id }
  }

  // This path returns only verified provider acceptance and uses a stable Resend key.
  async sendRestock(to: string, data: BackInStockEmailProps, idempotencyKey: string): Promise<string> {
    const content = await this.buildContent(Templates.BACK_IN_STOCK satisfies Template, data)
    const { data: result, error } = await this.resendClient.emails.send(
      {
        from: this.options.from,
        to: [to],
        ...(this.options.reply_to ? { replyTo: this.options.reply_to } : {}),
        ...content,
      },
      { idempotencyKey }
    )
    if (error || !result?.id) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Restock email was not confirmed by Resend")
    return result.id
  }
}

export default ResendNotificationProviderService
