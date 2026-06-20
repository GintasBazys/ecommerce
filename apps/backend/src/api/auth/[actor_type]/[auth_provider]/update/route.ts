import {
  getAuthContextFromJwtToken,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import type { ICacheService } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import {
  getPasswordResetTokenCacheKey,
  getRemainingPasswordResetTokenTtl,
  type PasswordResetTokenState,
} from "../../../../../lib/password-reset"

export const PostAuthUpdateSchema = z.object({
  password: z.string().min(1),
  email: z.string().optional(),
  token: z.string().optional(),
})

type PostAuthUpdateBody = z.infer<typeof PostAuthUpdateSchema>
type ResetPasswordAuthContext = {
  entity_id?: string
}

const INVALID_TOKEN_ERROR = "This reset link is invalid, expired, or has already been used. Please request a new password reset email."

export const POST = async (
  req: MedusaRequest<PostAuthUpdateBody>,
  res: MedusaResponse
) => {
  const { actor_type, auth_provider } = req.params
  const authService = req.scope.resolve(Modules.AUTH)
  const cacheService = req.scope.resolve<ICacheService>(Modules.CACHE)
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

  const cacheKey = getPasswordResetTokenCacheKey(token)
  const tokenState = await cacheService.get<PasswordResetTokenState>(cacheKey)

  if (!tokenState || tokenState.status !== "active" || tokenState.expires_at <= Date.now()) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, INVALID_TOKEN_ERROR)
  }

  const remainingTtl = getRemainingPasswordResetTokenTtl(tokenState)

  await cacheService.set(
    cacheKey,
    { ...tokenState, status: "consuming" },
    remainingTtl
  )

  try {
    const updateData = {
      ...req.validatedBody,
      entity_id: providerIdentity.entity_id,
    }

    const { authIdentity, success, error } = await authService.updateProvider(auth_provider, updateData)

    if (success && authIdentity) {
      await cacheService.invalidate(cacheKey).catch(() => void 0)
      return res.status(200).json({ success: true })
    }

    await cacheService.set(cacheKey, tokenState, remainingTtl).catch(() => void 0)
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, error || "Unauthorized")
  } catch (error) {
    await cacheService.set(cacheKey, tokenState, remainingTtl).catch(() => void 0)

    if (error instanceof MedusaError) {
      throw error
    }

    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Could not reset password. Please request a new reset link and try again."
    )
  }
}
