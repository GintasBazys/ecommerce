import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

export type UpdateAuthProviderPasswordStepInput = {
  auth_provider: string
  data: Record<string, unknown> & { entity_id: string }
}

export const updateAuthProviderPasswordStep = createStep(
  "update-auth-provider-password",
  async (input: UpdateAuthProviderPasswordStepInput, { container }) => {
    const authService = container.resolve(Modules.AUTH)
    const { authIdentity, success, error } = await authService.updateProvider(input.auth_provider, input.data)

    if (!success || !authIdentity) {
      throw new MedusaError(MedusaError.Types.UNAUTHORIZED, error || "Unauthorized")
    }

    return new StepResponse({ success: true })
  }
)
