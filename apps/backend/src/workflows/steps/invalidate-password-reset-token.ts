import type { ICacheService } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { getPasswordResetTokenCacheKey } from "../../lib/password-reset"

export type InvalidatePasswordResetTokenStepInput = {
  token: string
}

/** Removes a used reset token. The password is already changed, so a cache failure must not fail the reset. */
export const invalidatePasswordResetTokenStep = createStep(
  "invalidate-password-reset-token",
  async (input: InvalidatePasswordResetTokenStepInput, { container }) => {
    const cacheService = container.resolve<ICacheService>(Modules.CACHE)
    await cacheService.invalidate(getPasswordResetTokenCacheKey(input.token)).catch(() => void 0)

    return new StepResponse(undefined)
  }
)
