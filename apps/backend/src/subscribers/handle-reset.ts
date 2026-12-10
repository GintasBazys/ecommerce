import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import type { ICacheService } from "@medusajs/framework/types"
import { getEmailLinks, type PasswordResetEmailProps, Templates } from "../lib/email"
import {
  createPasswordResetTokenState,
  getPasswordResetTokenCacheKey,
  getRemainingPasswordResetTokenTtl,
} from "../lib/password-reset"
import { getStorefrontUrl, normalizeUrl } from "../lib/storefront-url"

// Emails a password reset link: customers go to the storefront's /reset-password, admin users to the
// admin's. The token is remembered so it can be used once (src/lib/password-reset.ts).
export default async function resetPasswordTokenHandler({
  event: {
    data: { entity_id: email, token, actor_type },
  },
  container,
}: SubscriberArgs<{ entity_id: string; token: string; actor_type: string }>) {
  const notificationModuleService = container.resolve(Modules.NOTIFICATION)
  const cacheService = container.resolve<ICacheService>(Modules.CACHE)
  const config = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE)
  const adminConfig = config.admin || {}

  let urlPrefix = ""

  if (actor_type === "customer") {
    urlPrefix = getStorefrontUrl(adminConfig.storefrontUrl)
  } else {
    const backendUrl =
      normalizeUrl(process.env.MEDUSA_BACKEND_URL) || (adminConfig.backendUrl !== "/" ? normalizeUrl(adminConfig.backendUrl) : "")
    const adminPath = adminConfig.path || "/app"
    urlPrefix = `${backendUrl}${adminPath}`
  }

  const tokenState = createPasswordResetTokenState()

  await cacheService.set(getPasswordResetTokenCacheKey(token), tokenState, getRemainingPasswordResetTokenTtl(tokenState))

  await notificationModuleService.createNotifications({
    to: email,
    channel: "email",
    template: Templates.PASSWORD_RESET,
    data: {
      reset_url: getEmailLinks().resetPassword(urlPrefix, token, email),
    } satisfies PasswordResetEmailProps,
  })
}

export const config: SubscriberConfig = {
  event: "auth.password_reset",
}
