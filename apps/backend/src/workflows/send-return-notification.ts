import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { toNotifications } from "../lib/email-query"
import { buildReturnEmail, RETURN_EMAIL_FIELDS, ReturnEmailTemplate, ReturnQueryResult } from "../lib/return-email"
import { applyTranslationsStep } from "./steps/apply-translations"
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

    // Return reasons in the language the order was placed in.
    const locale = transform({ returns }, ({ returns }) => (returns[0] as ReturnQueryResult | undefined)?.order?.locale ?? null)
    const translated = applyTranslationsStep({ records: returns as Record<string, unknown>[], locale })

    // Nothing is sent for an order without an email address.
    const notifications = transform({ translated, template }, ({ translated, template }) =>
      toNotifications(buildReturnEmail(translated[0] as unknown as ReturnQueryResult, template))
    )
    return new WorkflowResponse(sendNotificationStep(notifications))
  }
)
