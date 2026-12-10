import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { toNotifications } from "../lib/email-query"
import { buildReturnEmail, RETURN_EMAIL_FIELDS, ReturnEmailTemplate, ReturnQueryResult } from "../lib/return-email"
import { sendNotificationStep } from "./steps/send-notification"

type WorkflowInput = {
  return_id: string
  template: ReturnEmailTemplate
}

// Emails the customer about a return: requested and received (src/subscribers/), label sent and
// declined (src/workflows/review-return.ts).
export const sendReturnNotificationWorkflow = createWorkflow(
  "send-return-notification",
  ({ return_id, template }: WorkflowInput) => {
    const { data: returns } = useQueryGraphStep({
      entity: "return",
      fields: RETURN_EMAIL_FIELDS,
      filters: { id: return_id },
      options: { throwIfKeyNotFound: true },
    })

    const notifications = transform({ returns, template }, ({ returns, template }) =>
      toNotifications(buildReturnEmail(returns[0] as ReturnQueryResult, template))
    )

    // An order without an email gives an empty list, and nothing is sent.
    return new WorkflowResponse(sendNotificationStep(notifications))
  }
)
