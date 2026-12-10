import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { toNotifications } from "../lib/email-query"
import { buildFulfillmentEmail, FULFILLMENT_EMAIL_FIELDS, type FulfillmentEmailTemplate, FulfillmentQueryResult } from "../lib/order-email"
import { sendNotificationStep } from "./steps/send-notification"

// Emails the customer about one fulfillment of their order: packed (order.fulfillment_created),
// shipped (shipment.created) or delivered (delivery.created). See src/subscribers/.
export const sendFulfillmentNotificationWorkflow = createWorkflow(
  "send-fulfillment-notification",
  ({ fulfillment_id, template }: { fulfillment_id: string; template: FulfillmentEmailTemplate }) => {
    const { data: fulfillments } = useQueryGraphStep({
      entity: "fulfillment",
      fields: FULFILLMENT_EMAIL_FIELDS,
      filters: { id: fulfillment_id },
      options: { throwIfKeyNotFound: true },
    })

    // Nothing is sent for a fulfillment without an order (a return's), or an order that opted out or
    // has no email address.
    const notifications = transform({ fulfillments, template }, ({ fulfillments, template }) =>
      toNotifications(buildFulfillmentEmail(fulfillments[0] as FulfillmentQueryResult, template))
    )
    return new WorkflowResponse(sendNotificationStep(notifications))
  }
)
