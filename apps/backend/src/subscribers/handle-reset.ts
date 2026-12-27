import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import type { ICachingModuleService } from "@medusajs/framework/types"
import { customerEmailLocale } from "../lib/customer-locale"
import { resetPasswordUrl, Templates } from "../lib/email"
import { toNotifications } from "../lib/email-query"
import {
  createPasswordResetTokenState,
  getPasswordResetTokenCacheKey,
  passwordResetTokenCacheEntry,
} from "../lib/password-reset"
import { getStorefrontUrl, normalizeUrl } from "../lib/storefront-url"
import { type ShopLocale, toShopLocale } from "../lib/locales"

// Emails a password reset link: customers go to the storefront's /reset-password, admin users to the
// admin's. The token is remembered so it can be used once (src/lib/password-reset.ts). Customers get the
// email, and the reset page, in the language of the page they asked from (the storefront sends it as
// `metadata.locale`), else in their saved language (src/lib/customer-locale.ts); admin users get English.
export default async function resetPasswordTokenHandler({
  event: {
    data: { entity_id: email, token, actor_type, metadata },
  },
  container,
}: SubscriberArgs<{ entity_id: string; token: string; actor_type: string; metadata?: Record<string, unknown> }>) {
  const notificationModuleService = container.resolve(Modules.NOTIFICATION)
  const caching = container.resolve<ICachingModuleService>(Modules.CACHING)
  const config = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE)
  const adminConfig = config.admin || {}

  let urlPrefix = ""
  let locale: ShopLocale = "en"

  if (actor_type === "customer") {
    urlPrefix = getStorefrontUrl()
    const requested = metadata?.locale
    locale = typeof requested === "string" && requested ? toShopLocale(requested) : await customerEmailLocale(container, { email })
  } else {
    const backendUrl =
      normalizeUrl(process.env.MEDUSA_BACKEND_URL) || (adminConfig.backendUrl !== "/" ? normalizeUrl(adminConfig.backendUrl) : "")
    const adminPath = adminConfig.path || "/app"
    urlPrefix = `${backendUrl}${adminPath}`
  }

  const tokenState = createPasswordResetTokenState()
  const tokenKey = getPasswordResetTokenCacheKey(token)

  await caching.set(passwordResetTokenCacheEntry(tokenKey, tokenState))

  await notificationModuleService.createNotifications(
    toNotifications({
      to: email,
      template: Templates.PASSWORD_RESET,
      // Holds the token's hash, never the token.
      idempotency_key: tokenKey,
      data: { reset_url: resetPasswordUrl(urlPrefix, token, email, locale), locale },
    })
  )
}

export const config: SubscriberConfig = {
  event: "auth.password_reset",
}
