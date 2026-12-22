import crypto from "node:crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import type { MedusaRequestHandler, MiddlewareRoute, MiddlewareVerb } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

import { findEmailpassIdentity } from "./emailpass-identity"
import { requireStorefrontProxy } from "./storefront-proxy"

// Whether an admin user logs in with this email, or was invited with it. Everyone counts while there is no
// admin yet, so the first one can sign up.
const isAdminEmail = async (container: MedusaContainer, email: string): Promise<boolean> => {
  const identity = await findEmailpassIdentity(container, email)
  if (identity?.app_metadata?.user_id) {
    return true
  }

  const userService = container.resolve(Modules.USER)
  const invites = await userService.listInvites({ email }, { select: ["id", "accepted", "expires_at"] })
  if (invites.some((invite) => !invite.accepted && new Date(invite.expires_at) > new Date())) {
    return true
  }

  const [anyUser] = await userService.listUsers({}, { select: ["id"], take: 1 })
  return !anyUser
}

// Lets a request through when the email in its body is an admin's; `refuse` answers any other. Medusa itself
// refuses a missing or malformed email.
const adminEmailsOnly =
  (emailField: "email" | "identifier", refuse: MedusaRequestHandler): MedusaRequestHandler =>
  async (req, res, next) => {
    const email = (req.body as Record<string, unknown> | undefined)?.[emailField]

    return typeof email !== "string" || (await isAdminEmail(req.scope, email)) ? next() : refuse(req, res, next)
  }

// Has Medusa refuse the login itself, in the same words and time as a wrong password, so the answer doesn't tell
// which emails are admins'.
const failLogin: MedusaRequestHandler = (req, _res, next) => {
  req.body = { ...(req.body as object), password: crypto.randomUUID() }
  next()
}

const refuseRegistration: MedusaRequestHandler = (_req, res) => {
  res.status(401).json({ type: "unauthorized", message: "This email has no pending invite" })
}

// What Medusa answers for an email without an account.
const ignoreReset: MedusaRequestHandler = (_req, res) => {
  res.sendStatus(201)
}

const guardRoute = (path: string, methods: MiddlewareVerb[], guardAdmin: MedusaRequestHandler): MiddlewareRoute => {
  const guard: MedusaRequestHandler = (req, res, next) => {
    if (req.params.auth_provider !== "emailpass") {
      return next()
    }

    return req.params.actor_type === "user" ? guardAdmin(req, res, next) : requireStorefrontProxy(req, res, next)
  }

  return { matcher: `/auth/:actor_type/:auth_provider${path}`, methods, middlewares: [guard] }
}

/**
 * Guards for Medusa's email and password routes. Medusa checks the same passwords whatever the actor type, even
 * one that doesn't exist, so customers' logins must be guarded on all of them:
 * - `user` (the admin) is called from the browser, so it stays public, but only for admins' emails;
 * - any other actor type must come through the storefront, which runs Turnstile first.
 *
 * They read the decoded route parameters: a matcher with the literal path misses /auth/customer/%65mailpass,
 * which still reaches Medusa's route.
 */
export const emailpassGuardRoutes: MiddlewareRoute[] = [
  // Medusa logs in on GET as well as POST.
  guardRoute("", ["GET", "POST"], adminEmailsOnly("email", failLogin)),
  guardRoute("/register", ["POST"], adminEmailsOnly("email", refuseRegistration)),
  guardRoute("/reset-password", ["POST"], adminEmailsOnly("identifier", ignoreReset)),
  // Changing a password needs the token from the reset email, so any admin request may go on to that check.
  guardRoute("/update", ["POST"], (_req, _res, next) => next()),
]
