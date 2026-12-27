import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { cancelReturnWorkflow, uploadFilesWorkflow, useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { Templates } from "../lib/email"
import { detectFileType } from "../lib/file-type"
import { shipByDate } from "../lib/return-status"
import {
  assignReturnLocationStep,
  cancelReturnFulfillmentsStep,
  emailReturnDecisionStep,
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

const LABEL_NAMES = { "application/pdf": "return-label.pdf", "image/png": "return-label.png", "image/jpeg": "return-label.jpg" }

// Staff approve the request by sending the return label (a PDF, PNG or JPEG as base64). It has the customer's name and
// address on it, so it is stored as a private file: its link can't be guessed (src/modules/file-local) and isn't cached.
export const sendReturnLabelWorkflow = createWorkflow(
  "send-return-label",
  ({ return_id, content }: { return_id: string; content: string }) => {
    useRequestedReturn(return_id)

    const upload = transform({ content }, ({ content }) => {
      const mimeType = detectFileType(Buffer.from(content, "base64")) ?? "application/pdf"
      return { files: [{ filename: LABEL_NAMES[mimeType], mimeType, content, access: "private" as const }] }
    })
    const files = uploadFilesWorkflow.runAsStep({ input: upload })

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
    const orderReturn = useRequestedReturn(return_id)

    const metadata = transform({ reason }, ({ reason }) => ({ declined_at: new Date().toISOString(), decline_reason: reason }))
    updateReturnMetadataStep({ return_id, metadata })
    cancelReturnFulfillmentsStep(transform({ orderReturn }, ({ orderReturn }) => orderReturn.fulfillments))
    cancelReturnWorkflow.runAsStep({ input: { return_id } })

    const emailed = emailReturnDecisionStep({ return_id, template: Templates.RETURN_DECLINED })
    return new WorkflowResponse({ return_id, emailed })
  }
)

// The customer withdraws their own request from the order page, before the label was sent.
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
