import {
  getAuthContextFromJwtToken,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { INVALID_PASSWORD_RESET_TOKEN_ERROR as INVALID_TOKEN_ERROR } from "../../../../../lib/password-reset"
import { resetPasswordWorkflow } from "../../../../../workflows/reset-password"
import { linkEmailpassIdentityToCustomer } from "../../../../../lib/link-customer-identity"

export const PostAuthUpdateSchema = z.object({
  password: z.string().min(1),
  email: z.string().optional(),
  token: z.string().optional(),
})

type PostAuthUpdateBody = z.infer<typeof PostAuthUpdateSchema>
type ResetPasswordAuthContext = {
  entity_id?: string
}

export const POST = async (
  req: MedusaRequest<PostAuthUpdateBody>,
  res: MedusaResponse
) => {
  const { actor_type, auth_provider } = req.params
  const authService = req.scope.resolve(Modules.AUTH)
  const { http } = req.scope.resolve(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig
  const authHeader = req.headers.authorization
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : ""

  if (!http.jwtSecret) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "JWT secret is not configured")
  }

  const authContext = getAuthContextFromJwtToken(
    authHeader,
    http.jwtSecret,
    ["bearer"],
    [actor_type],
    http.jwtPublicKey,
    http.jwtVerifyOptions ?? http.jwtOptions
  )

  const resetAuthContext = authContext as ResetPasswordAuthContext | null

  if (!token || !resetAuthContext?.entity_id) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, INVALID_TOKEN_ERROR)
  }

  const [providerIdentity] = await authService.listProviderIdentities(
    {
      entity_id: resetAuthContext.entity_id,
      provider: auth_provider,
    },
    {
      select: ["entity_id"],
    }
  )

  if (!providerIdentity?.entity_id) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, INVALID_TOKEN_ERROR)
  }

  const { result, errors } = await resetPasswordWorkflow(req.scope).run({
    input: {
      token,
      auth_provider,
      data: {
        ...req.validatedBody,
        entity_id: providerIdentity.entity_id,
      },
    },
    throwOnError: false,
  })

  if (!errors.length && result?.success) {
    // The used reset link proves the email is theirs, so a login left unlinked (see
    // linkEmailpassIdentityToCustomer) can now be joined to their account.
    if (actor_type === "customer" && auth_provider === "emailpass") {
      await linkEmailpassIdentityToCustomer(req.scope, providerIdentity.entity_id).catch((error: unknown) => {
        req.scope.resolve(ContainerRegistrationKeys.LOGGER).error("Could not link the email login to its customer after a password reset", error as Error)
      })
    }

    return res.status(200).json({ success: true })
  }

  // Invalid tokens and rejected passwords keep their message; anything else gets a generic one.
  const error = errors[0]?.error as { type?: unknown; message?: unknown } | undefined

  if (error?.type === MedusaError.Types.UNAUTHORIZED && typeof error.message === "string") {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, error.message)
  }

  throw new MedusaError(
    MedusaError.Types.INVALID_DATA,
    "Could not reset password. Please request a new reset link and try again."
  )
}
