import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { cancelReturnWorkflow, useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { RETURN_DECLINED_TEMPLATE, RETURN_LABEL_TEMPLATE } from "../lib/return-email"
import { shipByDate } from "../lib/return-status"
import { sendReturnNotificationWorkflow } from "./send-return-notification"
import {
  assignReturnLocationStep,
  cancelReturnFulfillmentsStep,
  ReviewableReturn,
  updateReturnMetadataStep,
  validateRequestedReturnStep,
} from "./steps/return-review"

// Staff and customer actions on a requested return, on top of Medusa's request → receive flow. What
// happened is kept on the return's metadata (src/lib/return-status.ts), which the storefront shows.

const RETURN_FIELDS = ["id", "order_id", "status", "metadata", "fulfillments.id", "fulfillments.canceled_at"]

function useRequestedReturn(return_id: string, order_id?: string) {
  const { data } = useQueryGraphStep({
    entity: "return",
    fields: RETURN_FIELDS,
    filters: { id: return_id },
    options: { throwIfKeyNotFound: true },
  }).config({ name: "get-requested-return" })
  const orderReturn = transform({ data }, ({ data }) => data[0] as unknown as ReviewableReturn)

  validateRequestedReturnStep({ orderReturn, order_id })
  return orderReturn
}

// Staff approve the request by sending the return label (a file uploaded in the admin).
export const sendReturnLabelWorkflow = createWorkflow(
  "send-return-label",
  ({ return_id, label_url }: { return_id: string; label_url: string }) => {
    useRequestedReturn(return_id)

    const metadata = transform({ label_url }, ({ label_url }) => {
      const now = new Date()
      return { label_url, label_sent_at: now.toISOString(), ship_by: shipByDate(now) }
    })
    updateReturnMetadataStep({ return_id, metadata })

    sendReturnNotificationWorkflow.runAsStep({ input: { return_id, template: RETURN_LABEL_TEMPLATE } })
    return new WorkflowResponse({ return_id })
  }
)

// Staff turn the request down with a reason the customer sees.
export const declineReturnWorkflow = createWorkflow(
  "decline-return",
  ({ return_id, reason }: { return_id: string; reason: string }) => {
    const orderReturn = useRequestedReturn(return_id)

    const metadata = transform({ reason }, ({ reason }) => ({ declined_at: new Date().toISOString(), decline_reason: reason }))
    updateReturnMetadataStep({ return_id, metadata })
    cancelReturnFulfillmentsStep(transform({ orderReturn }, ({ orderReturn }) => orderReturn.fulfillments))
    cancelReturnWorkflow.runAsStep({ input: { return_id } })

    sendReturnNotificationWorkflow.runAsStep({ input: { return_id, template: RETURN_DECLINED_TEMPLATE } })
    return new WorkflowResponse({ return_id })
  }
)

// The customer withdraws their own request from the order page, before anything was received.
export const cancelCustomerReturnWorkflow = createWorkflow(
  "cancel-customer-return",
  ({ return_id, order_id }: { return_id: string; order_id: string }) => {
    const orderReturn = useRequestedReturn(return_id, order_id)

    const metadata = transform({}, () => ({ canceled_by_customer_at: new Date().toISOString() }))
    updateReturnMetadataStep({ return_id, metadata })
    cancelReturnFulfillmentsStep(transform({ orderReturn }, ({ orderReturn }) => orderReturn.fulfillments))
    cancelReturnWorkflow.runAsStep({ input: { return_id } })

    return new WorkflowResponse({ return_id })
  }
)

// Gives a storefront-requested return the stock location of its return shipping option, so staff can
// receive it (see assignReturnLocationStep). Runs when the return is requested.
export const assignReturnLocationWorkflow = createWorkflow("assign-return-location", (input: { return_id: string }) => {
  return new WorkflowResponse(assignReturnLocationStep(input))
})
