import { ContainerRegistrationKeys, Modules, MedusaError } from "@medusajs/framework/utils"
import type { UpdateFulfillmentDTO } from "@medusajs/framework/types"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { asError } from "../../lib/error-reporting"
import { detectFileType } from "../../lib/file-type"
import type { ReturnEmailTemplate } from "../../lib/return-email"
import { readReturnMetadata, ReturnMetadata } from "../../lib/return-status"
import { sendReturnNotificationWorkflow } from "../send-return-notification"

export type ReviewableReturn = {
  id: string
  order_id: string
  status: string
  metadata?: Record<string, unknown> | null
  fulfillments?: ({ id: string; canceled_at?: Date | string | null } | null)[] | null
}

// Only a return the customer requested and nobody has received, declined or canceled can be acted on.
export const validateRequestedReturnStep = createStep("validate-requested-return", async (orderReturn: ReviewableReturn) => {
  if (orderReturn.status !== "requested") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `This return is ${orderReturn.status} and can no longer be changed`)
  }
  return new StepResponse(undefined)
})

// A customer only cancels a return of the order the storefront checked (`order_id`), and only until the label is sent,
// since the parcel may already be on its way.
export const validateCustomerCancelStep = createStep(
  "validate-customer-cancel",
  async ({ orderReturn, order_id }: { orderReturn: ReviewableReturn; order_id: string }) => {
    if (orderReturn.order_id !== order_id) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Return not found")
    }
    if (readReturnMetadata(orderReturn.metadata).label_sent_at) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The return label was already sent, so this return can no longer be canceled")
    }
    return new StepResponse(undefined)
  }
)

const LABEL_NAMES = { "application/pdf": "return-label.pdf", "image/png": "return-label.png", "image/jpeg": "return-label.jpg" }

// The return label (base64) as a private file to upload.
export const returnLabelFileStep = createStep("return-label-file", async (content: string) => {
  const mimeType = detectFileType(Buffer.from(content, "base64"))
  if (!mimeType) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "The return label must be a PDF, PNG or JPEG file")
  }
  return new StepResponse({ filename: LABEL_NAMES[mimeType], mimeType, content, access: "private" as const })
})

// Sets these keys of the return's metadata; compensation puts their previous values back. Medusa merges metadata, and
// removes a key set to an empty string.
export const updateReturnMetadataStep = createStep(
  "update-return-metadata",
  async ({ return_id, metadata }: { return_id: string; metadata: ReturnMetadata }, { container }) => {
    const orderModule = container.resolve(Modules.ORDER)
    const current = await orderModule.retrieveReturn(return_id, { select: ["id", "metadata"] })
    const previous = (current.metadata ?? {}) as Record<string, unknown>

    await orderModule.updateReturns([{ selector: { id: return_id }, data: { metadata } }])

    return new StepResponse(undefined, { return_id, metadata: Object.fromEntries(Object.keys(metadata).map((key) => [key, previous[key] ?? ""])) })
  },
  async (data, { container }) => {
    if (!data) {
      return
    }
    await container
      .resolve(Modules.ORDER)
      .updateReturns([{ selector: { id: data.return_id }, data: { metadata: data.metadata } }])
  }
)

// Medusa only cancels a return whose return shipment is canceled first. Customer-requested returns get
// one from the return shipping option; nothing has been shipped yet, so canceling it is safe.
export const cancelReturnFulfillmentsStep = createStep(
  "cancel-return-fulfillments",
  async (fulfillments: ReviewableReturn["fulfillments"], { container }) => {
    const fulfillmentModule = container.resolve(Modules.FULFILLMENT)
    const canceled: string[] = []
    for (const fulfillment of fulfillments ?? []) {
      if (fulfillment && !fulfillment.canceled_at) {
        await fulfillmentModule.cancelFulfillment(fulfillment.id)
        canceled.push(fulfillment.id)
      }
    }

    return new StepResponse(undefined, canceled)
  },
  async (canceled, { container }) => {
    const fulfillmentModule = container.resolve(Modules.FULFILLMENT)
    for (const id of canceled ?? []) {
      // The type leaves canceled_at out. The shop's fulfillment provider is manual, so there is no carrier to tell.
      await fulfillmentModule.updateFulfillment(id, { canceled_at: null } as UpdateFulfillmentDTO)
    }
  }
)

// Emails the customer what staff decided. The decision stands when the email fails: it is recorded as failed and tried
// again later (src/jobs/retry-failed-emails.ts). Says whether it was sent.
export const emailReturnDecisionStep = createStep(
  "email-return-decision",
  async (input: { return_id: string; template: ReturnEmailTemplate }, { container }) => {
    try {
      await sendReturnNotificationWorkflow(container).run({ input })
      return new StepResponse(true)
    } catch (error) {
      container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`Could not send the ${input.template} email for return ${input.return_id}`, asError(error))
      return new StepResponse(false)
    }
  }
)

// Medusa's store return workflow takes the warehouse from the return shipping option for the shipment,
// but only saves `location_id` on the return when the request passes one, and the storefront doesn't (it
// must not choose stock locations). Without it, receiving the return fails ("Cannot receive the Return at
// location null"), so this fills it in from the return's shipping option. Returns that have one are left alone.
export const assignReturnLocationStep = createStep(
  "assign-return-location",
  async ({ return_id }: { return_id: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: returns } = await query.graph({
      entity: "return",
      fields: ["id", "location_id", "shipping_methods.shipping_option_id"],
      filters: { id: return_id },
    })
    const orderReturn = returns[0] as
      | { location_id?: string | null; shipping_methods?: ({ shipping_option_id?: string | null } | null)[] | null }
      | undefined
    const optionId = orderReturn?.shipping_methods?.find((method) => method?.shipping_option_id)?.shipping_option_id

    if (!orderReturn || orderReturn.location_id || !optionId) {
      return new StepResponse(null, null)
    }

    const { data: options } = await query.graph({
      entity: "shipping_option",
      fields: ["id", "service_zone.fulfillment_set.location.id"],
      filters: { id: optionId },
    })
    const locationId = options[0]?.service_zone?.fulfillment_set?.location?.id

    if (!locationId) {
      return new StepResponse(null, null)
    }

    await container.resolve(Modules.ORDER).updateReturns([{ selector: { id: return_id }, data: { location_id: locationId } }])

    return new StepResponse(locationId, return_id)
  },
  async (returnId, { container }) => {
    if (returnId) {
      await container.resolve(Modules.ORDER).updateReturns([{ selector: { id: returnId }, data: { location_id: null } }])
    }
  }
)
