import crypto from "node:crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import type { MedusaRequestHandler, MiddlewareRoute, MiddlewareVerb } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

import { createAttemptLimit, toClientKey } from "./attempt-limit"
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

type EmailField = "email" | "identifier"

const emailIn = (body: unknown, field: EmailField): string | undefined => {
  const email = (body as Record<string, unknown> | undefined)?.[field]
  return typeof email === "string" ? email : undefined
}

// Lets a request through when the email in its body passes `isAllowed`; `refuse` answers any other. Medusa itself
// refuses a missing or malformed email.
const onlyEmails =
  (isAllowed: EmailCheck, emailField: EmailField, refuse: MedusaRequestHandler): MedusaRequestHandler =>
  async (req, res, next) => {
    const email = emailIn(req.body, emailField)

    return email === undefined || (await isAllowed(req.scope, email)) ? next() : refuse(req, res, next)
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

const FIFTEEN_MINUTES = 15 * 60 * 1000
const MAX_EMAIL_LENGTH = 254

// Attempts on the admin's public routes, which guess a password, or cost a slow password hash or an email each. The
// limit per email is for guesses spread over many addresses. It is higher, because anyone can use it up and so keep
// that admin from logging in for a while.
const attemptsPerClient = createAttemptLimit({ limit: 20, windowMs: FIFTEEN_MINUTES })
const attemptsPerEmail = createAttemptLimit({ limit: 100, windowMs: FIFTEEN_MINUTES })

// `req.ip` is the visitor's address as Caddy resolved it (deploy/hetzner/Caddyfile).
const limitAttempts =
  (emailField: EmailField, guard: MedusaRequestHandler): MedusaRequestHandler =>
  (req, res, next) => {
    const email = emailIn(req.body, emailField)
    const retryAfter =
      attemptsPerClient.take(toClientKey(req.ip ?? "")) ||
      (email ? attemptsPerEmail.take(email.slice(0, MAX_EMAIL_LENGTH).toLowerCase()) : 0)

    if (!retryAfter) {
      return guard(req, res, next)
    }

    res.setHeader("Retry-After", retryAfter)
    res.status(429).json({ type: "not_allowed", message: "Too many attempts. Please try again in a few minutes." })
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
 * - `user` (the admin) is called from the browser, so it stays public, but only for admins' emails and a limited
 *   number of attempts;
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
  guardRoute("", ["GET", "POST"], limitAttempts("email", onlyEmails(mayLogInAsAdmin, "email", failLogin))),
  guardRoute("/register", ["POST"], limitAttempts("email", onlyEmails(mayJoinAsAdmin, "email", refuseRegistration))),
  guardRoute("/reset-password", ["POST"], limitAttempts("identifier", onlyEmails(mayLogInAsAdmin, "identifier", ignoreReset))),
  // Changing a password needs the token from the reset email, so any admin request may go on to that check.
  guardRoute("/update", ["POST"], (_req, _res, next) => next()),
]
