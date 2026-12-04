  import {
    SubscriberArgs,
    type SubscriberConfig,
  } from "@medusajs/medusa"
  import { Modules, ContainerRegistrationKeys } from "@medusajs/framework/utils"
  import type { ICacheService } from "@medusajs/framework/types"
  import {
    createPasswordResetTokenState,
    getPasswordResetTokenCacheKey,
    getRemainingPasswordResetTokenTtl,
  } from "../lib/password-reset"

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
    const cacheService = container.resolve<ICacheService>(Modules.CACHE)
    const config = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE)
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
  
    const tokenState = createPasswordResetTokenState()

    await cacheService.set(
      getPasswordResetTokenCacheKey(token),
      tokenState,
      getRemainingPasswordResetTokenTtl(tokenState)
    )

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
