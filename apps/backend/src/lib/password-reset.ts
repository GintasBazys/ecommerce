import crypto from "node:crypto"

export const PASSWORD_RESET_TOKEN_TTL_SECONDS = 15 * 60

export type PasswordResetTokenState = {
  status: "active" | "consuming"
  expires_at: number
}

const getPasswordResetTokenHash = (token: string) => {
  return crypto.createHash("sha256").update(token).digest("hex")
}

export const getPasswordResetTokenCacheKey = (token: string) => {
  return `password-reset:${getPasswordResetTokenHash(token)}`
}

export const createPasswordResetTokenState = (): PasswordResetTokenState => ({
  status: "active",
  expires_at: Date.now() + PASSWORD_RESET_TOKEN_TTL_SECONDS * 1000,
})

const getRemainingPasswordResetTokenTtl = (state: PasswordResetTokenState) => {
  return Math.max(1, Math.ceil((state.expires_at - Date.now()) / 1000))
}

/**
 * The Caching Module entry for a token's state, kept until the link expires. It is not tied to any entity,
 * so it opts out of automatic invalidation and only goes when it expires or is cleared by key.
 */
export const passwordResetTokenCacheEntry = (key: string, state: PasswordResetTokenState) => ({
  key,
  data: state,
  ttl: getRemainingPasswordResetTokenTtl(state),
  options: { autoInvalidate: false },
})

export const INVALID_PASSWORD_RESET_TOKEN_ERROR =
  "This reset link is invalid, expired, or has already been used. Please request a new password reset email."
