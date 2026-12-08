import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { consumePasswordResetTokenStep } from "./steps/consume-password-reset-token"
import { invalidatePasswordResetTokenStep } from "./steps/invalidate-password-reset-token"
import { updateAuthProviderPasswordStep, UpdateAuthProviderPasswordStepInput } from "./steps/update-auth-provider-password"

export type ResetPasswordWorkflowInput = UpdateAuthProviderPasswordStepInput & {
  token: string
}

/**
 * Changes a password with a one-time reset token. If the update fails, the token step's
 * compensation makes the link usable again; on success the token is removed.
 */
export const resetPasswordWorkflow = createWorkflow("reset-password", function (input: ResetPasswordWorkflowInput) {
  consumePasswordResetTokenStep({ token: input.token })
  const result = updateAuthProviderPasswordStep({ auth_provider: input.auth_provider, data: input.data })
  invalidatePasswordResetTokenStep({ token: input.token })

  return new WorkflowResponse(result)
})
