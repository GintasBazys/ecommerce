import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { deleteReviewStep, DeleteReviewStepInput } from "./steps/delete-review"

export const deleteReviewWorkflow = createWorkflow("delete-review", function (input: DeleteReviewStepInput) {
  const result = deleteReviewStep(input)

  return new WorkflowResponse(result)
})
