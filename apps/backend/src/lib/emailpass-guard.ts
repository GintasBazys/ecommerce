import crypto from "node:crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import type { MedusaRequestHandler, MiddlewareRoute, MiddlewareVerb } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

import { findEmailpassIdentity } from "./emailpass-identity"
import { requireStorefrontProxy } from "./storefront-proxy"

type EmailCheck = (container: MedusaContainer, email: string) => Promise<boolean>

// Whether this email may sign up as an admin: it has a pending invite, or there is no admin yet.
const mayJoinAsAdmin: EmailCheck = async (container, email) => {
  const userService = container.resolve(Modules.USER)
  const invites = await userService.listInvites({ email }, { select: ["id", "accepted", "expires_at"] })
  if (invites.some((invite) => !invite.accepted && new Date(invite.expires_at) > new Date())) {
    return true
  }

  const [anyUser] = await userService.listUsers({}, { select: ["id"], take: 1 })
  return !anyUser
}

// Whether this email logs in as an admin, or is about to: someone who already has a customer login accepts an
// admin invite by logging in with it.
const mayLogInAsAdmin: EmailCheck = async (container, email) => {
  const identity = await findEmailpassIdentity(container, email)

  return Boolean(identity?.app_metadata?.user_id) || mayJoinAsAdmin(container, email)
}

// Lets a request through when the email in its body passes `isAllowed`; `refuse` answers any other. Medusa itself
// refuses a missing or malformed email.
const onlyEmails =
  (isAllowed: EmailCheck, emailField: "email" | "identifier", refuse: MedusaRequestHandler): MedusaRequestHandler =>
  async (req, res, next) => {
    const email = (req.body as Record<string, unknown> | undefined)?.[emailField]

    return typeof email !== "string" || (await isAllowed(req.scope, email)) ? next() : refuse(req, res, next)
  }

// Has Medusa refuse the login itself, in the same words and time as a wrong password, so the answer doesn't tell
// which emails are admins'. A missing or malformed password stays as it is: Medusa has its own answer for that.
const failLogin: MedusaRequestHandler = (req, _res, next) => {
  const body = req.body as Record<string, unknown>

  if (body.password && typeof body.password === "string") {
    req.body = { ...body, password: crypto.randomUUID() }
  }
  next()
}

// Existing admins get this too: they have nothing to register, and Medusa's "already exists" would name them.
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
 * Medusa's own http.requireActorAssociation would refuse customers on `user` too, but also logins without a customer
 * or admin yet, which the storefront's registration and password setup and admin invites depend on.
 *
 * They read the decoded route parameters: a matcher with the literal path misses /auth/customer/%65mailpass,
 * which still reaches Medusa's route.
 */
export const emailpassGuardRoutes: MiddlewareRoute[] = [
  // Medusa logs in on GET as well as POST.
  guardRoute("", ["GET", "POST"], onlyEmails(mayLogInAsAdmin, "email", failLogin)),
  guardRoute("/register", ["POST"], onlyEmails(mayJoinAsAdmin, "email", refuseRegistration)),
  guardRoute("/reset-password", ["POST"], onlyEmails(mayLogInAsAdmin, "identifier", ignoreReset)),
  // Changing a password needs the token from the reset email, so any admin request may go on to that check.
  guardRoute("/update", ["POST"], (_req, _res, next) => next()),
]
