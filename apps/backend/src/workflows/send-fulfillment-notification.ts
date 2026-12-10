import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { CreateNotificationDTO } from "@medusajs/framework/types"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { Templates } from "../lib/email"
import {
  buildFulfillmentEmail,
  FULFILLMENT_EMAIL_FIELDS,
  type FulfillmentEmailStage,
  FulfillmentQueryResult,
} from "../lib/order-email"
import { sendNotificationStep } from "./steps/send-notification"

type WorkflowInput = {
  fulfillment_id: string
  stage: FulfillmentEmailStage
  // The admin's "Send notification" toggle, off → true.
  no_notification?: boolean
}

const TEMPLATE_BY_STAGE = {
  fulfilled: Templates.ORDER_FULFILLED,
  shipped: Templates.ORDER_SHIPPED,
  delivered: Templates.ORDER_DELIVERED,
} as const

// Emails the customer about one fulfillment of their order: packed (order.fulfillment_created),
// shipped (shipment.created) or delivered (delivery.created). See src/subscribers/.
export const sendFulfillmentNotificationWorkflow = createWorkflow(
  "send-fulfillment-notification",
  ({ fulfillment_id, stage, no_notification }: WorkflowInput) => {
    const { data: fulfillments } = useQueryGraphStep({
      entity: "fulfillment",
      fields: FULFILLMENT_EMAIL_FIELDS,
      filters: { id: fulfillment_id },
      options: { throwIfKeyNotFound: true },
    })

    const notifications = transform(
      { fulfillments, stage, no_notification },
      ({ fulfillments, stage, no_notification }): CreateNotificationDTO[] => {
        const email = buildFulfillmentEmail(fulfillments[0] as unknown as FulfillmentQueryResult, stage, no_notification)
        return email ? [{ to: email.to, channel: "email", template: TEMPLATE_BY_STAGE[stage], data: email.data }] : []
      }
    )

    // Notifications turned off, a fulfillment without an order (a return's) or an order without an
    // email give an empty list, and nothing is sent.
    return new WorkflowResponse(sendNotificationStep(notifications))
  }
)
