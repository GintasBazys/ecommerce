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
    PASSWORD_RESET = "password-reset"
  }
  
  const templates: {[key in Templates]?: (props: unknown) => React.ReactNode} = {
      [Templates.ORDER_PLACED]: (props) =>
        orderPlacedEmail(props as Parameters<typeof orderPlacedEmail>[0]),
      [Templates.PASSWORD_RESET]: (props) =>
        passwordResetEmail(props as Parameters<typeof passwordResetEmail>[0]),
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
          subject: this.getTemplateSubject(notification.template as Templates),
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
    
      getTemplateSubject(template: Templates) {
        if (this.options.html_templates?.[template]?.subject) {
          return this.options.html_templates[template].subject
        }
        switch(template) {
          case Templates.ORDER_PLACED:
                return "Your Medusa Commerce order is confirmed"
          case Templates.PASSWORD_RESET:
                return "Reset your Medusa Commerce password"
          default:
            return "New Email"
        }
      }
    
  }
  
  export default ResendNotificationProviderService
