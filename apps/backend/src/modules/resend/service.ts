import { 
    AbstractNotificationProviderService, MedusaError
  } from "@medusajs/framework/utils"
  import { 
    Logger,
    ProviderSendNotificationDTO,
    ProviderSendNotificationResultsDTO,
  } from "@medusajs/framework/types"
  import { 
      CreateEmailOptions,
    Resend,
  } from "resend"
import { orderPlacedEmail } from "./emails/order-placed"
import { passwordResetEmail } from "./emails/password-reset"
import { backInStockEmail, BackInStockEmailProps } from "./emails/back-in-stock"
import { customerWelcomeEmail } from "./emails/customer-welcome"
import { returnRequestedEmail } from "./emails/return-requested"
import { returnReceivedEmail } from "./emails/return-received"
import { orderRefundedEmail } from "./emails/order-refunded"
import { returnLabelEmail } from "./emails/return-label"
import { returnDeclinedEmail } from "./emails/return-declined"
import { getReturnEmailSubject, ReturnEmailProps } from "../../lib/return-email"
import { getRefundEmailSubject, RefundEmailProps } from "../../lib/refund-email"
  
  type ResendOptions = {
    api_key: string
    from: string
    html_templates?: Record<string, {
      subject?: string
      content: string
    }>
  }

type InjectedDependencies = {
    logger: Logger
}  

enum Templates {
    ORDER_PLACED = "order-placed",
    PASSWORD_RESET = "password-reset",
    BACK_IN_STOCK = "back-in-stock",
    CUSTOMER_WELCOME = "customer-welcome",
    // Same values as RETURN_*_TEMPLATE in src/lib/return-email.ts.
    RETURN_REQUESTED = "return-requested",
    RETURN_RECEIVED = "return-received",
    RETURN_LABEL = "return-label",
    RETURN_DECLINED = "return-declined",
    // Same value as ORDER_REFUNDED_TEMPLATE in src/lib/refund-email.ts.
    ORDER_REFUNDED = "order-refunded",
  }
  
  const templates: {[key in Templates]?: (props: unknown) => React.ReactNode} = {
      [Templates.ORDER_PLACED]: (props) =>
        orderPlacedEmail(props as Parameters<typeof orderPlacedEmail>[0]),
      [Templates.PASSWORD_RESET]: (props) =>
        passwordResetEmail(props as Parameters<typeof passwordResetEmail>[0]),
      [Templates.BACK_IN_STOCK]: (props) => backInStockEmail(props as BackInStockEmailProps),
      [Templates.CUSTOMER_WELCOME]: (props) =>
        customerWelcomeEmail(props as Parameters<typeof customerWelcomeEmail>[0]),
      [Templates.RETURN_REQUESTED]: (props) => returnRequestedEmail(props as ReturnEmailProps),
      [Templates.RETURN_RECEIVED]: (props) => returnReceivedEmail(props as ReturnEmailProps),
      [Templates.RETURN_LABEL]: (props) => returnLabelEmail(props as ReturnEmailProps),
      [Templates.RETURN_DECLINED]: (props) => returnDeclinedEmail(props as ReturnEmailProps),
      [Templates.ORDER_REFUNDED]: (props) => orderRefundedEmail(props as RefundEmailProps),
  }
  
  
class ResendNotificationProviderService extends AbstractNotificationProviderService {
    static identifier = "notification-resend"
    private resendClient: Resend
    private options: ResendOptions
    private logger: Logger
  
    constructor(
        { logger }: InjectedDependencies,
        options: ResendOptions
    ) {
        super()
        this.resendClient = new Resend(options.api_key)
        this.options = options
        this.logger = logger
    }

    async send(
        notification: ProviderSendNotificationDTO
      ): Promise<ProviderSendNotificationResultsDTO> {
        const template = this.getTemplate(notification.template as Templates)
    
        if (!template) {
          this.logger.error(`Couldn't find an email template for ${notification.template}. The valid options are ${Object.values(Templates)}`)
          return {}
        }
    
        const commonOptions = {
          from: this.options.from,
          to: [notification.to],
          subject: this.getTemplateSubject(notification.template as Templates, notification.data),
        }
    
        const attachments = (notification as ProviderSendNotificationDTO & {
          attachments?: Array<{
            content?: Buffer | Uint8Array | number[] | string
            filename?: string
            content_type?: string
            disposition?: string
          }>
        }).attachments?.map((attachment) => ({
          filename: attachment.filename,
          content: Array.isArray(attachment.content) ? Buffer.from(attachment.content) : attachment.content,
          contentType: attachment.content_type,
          disposition: attachment.disposition,
        }))

        let emailOptions: CreateEmailOptions
        if (typeof template === "string") {
          emailOptions = {
            ...commonOptions,
            html: template,
            attachments,
          }
        } else {
          emailOptions = {
            ...commonOptions,
            react: template(notification.data),
            attachments,
          }
        }
    
        const { data, error } = await this.resendClient.emails.send(emailOptions)
    
        if (error || !data) {
          if (error) {
            this.logger.error("Failed to send email", error)
          } else {
            this.logger.error("Failed to send email: unknown error")
          }
          return {}
        }
    
        return { id: data.id }
      }

    // This path returns only verified provider acceptance and uses a stable Resend key.
    async sendRestock(to: string, data: BackInStockEmailProps, idempotencyKey: string): Promise<string> {
      const { data: result, error } = await this.resendClient.emails.send({
        from: this.options.from,
        to: [to],
        subject: this.getTemplateSubject(Templates.BACK_IN_STOCK),
        react: backInStockEmail(data),
      }, { idempotencyKey })
      if (error || !result?.id) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Restock email was not confirmed by Resend")
      return result.id
    }
    

    static validateOptions(options: Record<string, unknown>) {
        if (!options.api_key) {
          throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            "Option `api_key` is required in the provider's options."
          )
        }
        if (!options.from) {
          throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            "Option `from` is required in the provider's options."
          )
        }
      }
      getTemplate(template: Templates) {
        if (this.options.html_templates?.[template]) {
          return this.options.html_templates[template].content
        }
        const allowedTemplates = Object.keys(templates)
    
        if (!allowedTemplates.includes(template)) {
          return null
        }
    
        return templates[template]
      }
    
      // `data` lets a subject name the order (return and refund emails).
      getTemplateSubject(template: Templates, data?: unknown) {
        if (this.options.html_templates?.[template]?.subject) {
          return this.options.html_templates[template].subject
        }
        switch(template) {
          case Templates.ORDER_PLACED:
                return "Your Medusa Commerce order is confirmed"
          case Templates.PASSWORD_RESET:
                return "Reset your Medusa Commerce password"
          case Templates.BACK_IN_STOCK:
                return "Your item is back in stock"
          case Templates.CUSTOMER_WELCOME:
                return "Welcome to Medusa Commerce"
          case Templates.RETURN_REQUESTED:
          case Templates.RETURN_RECEIVED:
          case Templates.RETURN_LABEL:
          case Templates.RETURN_DECLINED:
                return getReturnEmailSubject(template, data)
          case Templates.ORDER_REFUNDED:
                return getRefundEmailSubject(data)
          default:
            return "New Email"
        }
      }
    
  }
  
  export default ResendNotificationProviderService
