import crypto from "node:crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

import { requireStorefrontProxy } from "./storefront-proxy"

export type EmailpassAction = "login" | "register" | "reset-password" | "update"

// Whether an admin user logs in with this email, or was invited with it. Everyone counts while there is no
// admin yet, so the first one can sign up.
const isAdminEmail = async (container: MedusaContainer, email: string): Promise<boolean> => {
  const authService = container.resolve(Modules.AUTH)
  const [providerIdentity] = await authService.listProviderIdentities(
    { entity_id: email, provider: "emailpass" },
    { select: ["auth_identity_id"] }
  )

  if (providerIdentity?.auth_identity_id) {
    const authIdentity = await authService.retrieveAuthIdentity(providerIdentity.auth_identity_id)
    if (authIdentity.app_metadata?.user_id) {
      return true
    }
  }

  const userService = container.resolve(Modules.USER)
  const invites = await userService.listInvites({ email }, { select: ["id", "accepted", "expires_at"] })
  if (invites.some((invite) => !invite.accepted && new Date(invite.expires_at) > new Date())) {
    return true
  }

  const [anyUser] = await userService.listUsers({}, { select: ["id"], take: 1 })
  return !anyUser
}

/**
 * Guards Medusa's email and password routes, /auth/:actor_type/:auth_provider and those below it. Medusa checks
 * the same passwords whatever the actor type, even one that doesn't exist, so customers' logins must be guarded
 * on all of them:
 * - `user` (the admin) is called from the browser, so it stays public, but only for admins' emails;
 * - any other actor type must come through the storefront, which runs Turnstile first.
 *
 * It reads the decoded route parameters: a matcher with the literal path misses /auth/customer/%65mailpass,
 * which still reaches Medusa's route.
 */
export const guardEmailpass =
  (action: EmailpassAction) => async (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
    const { actor_type, auth_provider } = req.params

    if (auth_provider !== "emailpass") {
      return next()
    }

    if (actor_type !== "user") {
      return requireStorefrontProxy(req, res, next)
    }

    const body = (req.body ?? {}) as Record<string, unknown>
    const email = action === "reset-password" ? body.identifier : body.email

    // Changing a password needs the token from the reset email. Medusa refuses a missing or malformed email.
    if (action === "update" || typeof email !== "string" || (await isAdminEmail(req.scope, email))) {
      return next()
    }

    if (action === "login") {
      // Medusa then refuses the login itself, in the same words and time as a wrong password, so the answer
      // doesn't tell which emails are admins'.
      req.body = { ...body, password: crypto.randomUUID() }
      return next()
    }

    if (action === "reset-password") {
      // What Medusa answers for an email without an account.
      res.sendStatus(201)
      return
    }

    res.status(401).json({ type: "unauthorized", message: "This email has no pending invite" })
  }
