import type { ICacheService } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  getPasswordResetTokenCacheKey,
  getRemainingPasswordResetTokenTtl,
  INVALID_PASSWORD_RESET_TOKEN_ERROR,
  type PasswordResetTokenState,
} from "../../lib/password-reset"

export type ConsumePasswordResetTokenStepInput = {
  token: string
}

type ConsumedToken = {
  cacheKey: string
  tokenState: PasswordResetTokenState
}

/** Marks an active reset token as in use, so a second request with the same link fails while this one runs. */
export const consumePasswordResetTokenStep = createStep(
  "consume-password-reset-token",
  async (input: ConsumePasswordResetTokenStepInput, { container }) => {
    const cacheService = container.resolve<ICacheService>(Modules.CACHE)
    const cacheKey = getPasswordResetTokenCacheKey(input.token)
    const tokenState = await cacheService.get<PasswordResetTokenState>(cacheKey)

    if (!tokenState || tokenState.status !== "active" || tokenState.expires_at <= Date.now()) {
      throw new MedusaError(MedusaError.Types.UNAUTHORIZED, INVALID_PASSWORD_RESET_TOKEN_ERROR)
    }

    await cacheService.set(cacheKey, { ...tokenState, status: "consuming" }, getRemainingPasswordResetTokenTtl(tokenState))

    return new StepResponse<void, ConsumedToken>(undefined, { cacheKey, tokenState })
  },
  async (consumed, { container }) => {
    if (!consumed) {
      return
    }

    // The password was not changed, so the link stays usable until it expires.
    const cacheService = container.resolve<ICacheService>(Modules.CACHE)
    await cacheService
      .set(consumed.cacheKey, consumed.tokenState, getRemainingPasswordResetTokenTtl(consumed.tokenState))
      .catch(() => void 0)
  }
)
