import { createWorkflow, transform, type WorkflowData, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { cancelReturnWorkflow, uploadFilesWorkflow, useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { Templates } from "../lib/email"
import { type ReturnMetadata, shipByDate } from "../lib/return-status"
import {
  assignReturnLocationStep,
  cancelReturnFulfillmentsStep,
  emailReturnDecisionStep,
  returnLabelFileStep,
  ReviewableReturn,
  updateReturnMetadataStep,
  validateCustomerCancelStep,
  validateRequestedReturnStep,
} from "./steps/return-review"

// Staff and customer actions on a requested return, on top of Medusa's request → receive flow. What
// happened is kept on the return's metadata (src/lib/return-status.ts), which the storefront shows.

const RETURN_FIELDS = ["id", "order_id", "status", "metadata", "fulfillments.id", "fulfillments.canceled_at"]

function useReturn(return_id: string) {
  const { data } = useQueryGraphStep({
    entity: "return",
    fields: RETURN_FIELDS,
    filters: { id: return_id },
    options: { throwIfKeyNotFound: true },
  }).config({ name: "get-return" })
  return transform({ data }, ({ data }) => data[0] as unknown as ReviewableReturn)
}

function cancelRequestedReturn(orderReturn: WorkflowData<ReviewableReturn>, metadata: WorkflowData<ReturnMetadata>) {
  updateReturnMetadataStep({ return_id: orderReturn.id, metadata })
  cancelReturnFulfillmentsStep(orderReturn.fulfillments)
  cancelReturnWorkflow.runAsStep({ input: { return_id: orderReturn.id } })
}

// Staff approve the request by sending the return label (a PDF, PNG or JPEG as base64). It has the customer's name and
// address on it, so it is stored as a private file: its link can't be guessed (src/modules/file-local) and isn't cached.
export const sendReturnLabelWorkflow = createWorkflow(
  "send-return-label",
  ({ return_id, content }: { return_id: string; content: string }) => {
    validateRequestedReturnStep(useReturn(return_id))

    const files = uploadFilesWorkflow.runAsStep({ input: { files: [returnLabelFileStep(content)] } })

    const metadata = transform({ files }, ({ files }) => {
      const now = new Date()
      return { label_url: files[0].url, label_sent_at: now.toISOString(), ship_by: shipByDate(now) }
    })
    updateReturnMetadataStep({ return_id, metadata })

    const emailed = emailReturnDecisionStep({ return_id, template: Templates.RETURN_LABEL })
    return new WorkflowResponse({ return_id, emailed })
  }
)

// Staff turn the request down with a reason the customer sees.
export const declineReturnWorkflow = createWorkflow(
  "decline-return",
  ({ return_id, reason }: { return_id: string; reason: string }) => {
    const orderReturn = useReturn(return_id)
    validateRequestedReturnStep(orderReturn)

    const metadata = transform({ reason }, ({ reason }) => ({ declined_at: new Date().toISOString(), decline_reason: reason }))
    cancelRequestedReturn(orderReturn, metadata)

    const emailed = emailReturnDecisionStep({ return_id, template: Templates.RETURN_DECLINED })
    return new WorkflowResponse({ return_id, emailed })
  }
)

// The customer withdraws their own request from the order page, before the label was sent.
export const cancelCustomerReturnWorkflow = createWorkflow(
  "cancel-customer-return",
  ({ return_id, order_id }: { return_id: string; order_id: string }) => {
    const orderReturn = useReturn(return_id)
    // First, so that nothing is said about a return of another order.
    validateCustomerCancelStep({ orderReturn, order_id })
    validateRequestedReturnStep(orderReturn)

    const metadata = transform({}, () => ({ canceled_by_customer_at: new Date().toISOString() }))
    cancelRequestedReturn(orderReturn, metadata)

    return new WorkflowResponse({ return_id })
  }
)

// Gives a storefront-requested return the stock location of its return shipping option, so staff can
// receive it (see assignReturnLocationStep). Runs when the return is requested.
export const assignReturnLocationWorkflow = createWorkflow("assign-return-location", (input: { return_id: string }) => {
  return new WorkflowResponse(assignReturnLocationStep(input))
})
