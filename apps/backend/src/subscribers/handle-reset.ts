import {
    SubscriberArgs,
    type SubscriberConfig,
  } from "@medusajs/medusa"
  import { Modules } from "@medusajs/framework/utils"

  const normalizeUrl = (value?: string) => value?.trim().replace(/^['\"]+|['\"]+$/g, "").replace(/\/$/, "") || ""

  const firstOrigin = (value?: string) => normalizeUrl(value?.split(",")[0])
  
  export default async function resetPasswordTokenHandler({
    event: { data: {
      entity_id: email,
      token,
      actor_type,
    } },
    container,
  }: SubscriberArgs<{ entity_id: string, token: string, actor_type: string }>) {
    const notificationModuleService = container.resolve(
      Modules.NOTIFICATION
    )
    const config = container.resolve("configModule")
    const adminConfig = config.admin || {}
  
    let urlPrefix = ""
  
    if (actor_type === "customer") {
      urlPrefix =
        normalizeUrl(process.env.STOREFRONT_URL) ||
        firstOrigin(process.env.STORE_CORS) ||
        normalizeUrl(adminConfig.storefrontUrl) ||
        "http://localhost:3000"
    } else {
      const backendUrl = normalizeUrl(process.env.MEDUSA_BACKEND_URL) ||
        (adminConfig.backendUrl !== "/" ? normalizeUrl(adminConfig.backendUrl) : "")
      const adminPath = adminConfig.path || "/app"
      urlPrefix = `${backendUrl}${adminPath}`
    }
  
    await notificationModuleService.createNotifications({
      to: email,
      channel: "email",
      // TODO replace with template ID in notification provider
      template: "password-reset",
      data: {
        // a URL to a frontend application
        reset_url: `${urlPrefix}/reset-password?token=${token}&email=${email}`,
      },
    })
  }
  
  export const config: SubscriberConfig = {
    event: "auth.password_reset",
  }
