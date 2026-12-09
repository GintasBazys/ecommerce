import { ContainerRegistrationKeys, Modules, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ReturnMetadata } from "../../lib/return-status"

export type ReviewableReturn = {
  id: string
  order_id: string
  status: string
  metadata?: Record<string, unknown> | null
  fulfillments?: ({ id: string; canceled_at?: Date | string | null } | null)[] | null
}

// Only a return the customer requested and nobody has received, declined or canceled can be acted on.
// `order_id` makes sure a storefront request only touches a return of the order it checked.
export const validateRequestedReturnStep = createStep(
  "validate-requested-return",
  async ({ orderReturn, order_id }: { orderReturn: ReviewableReturn; order_id?: string }) => {
    if (order_id && orderReturn.order_id !== order_id) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Return not found")
    }
    if (orderReturn.status !== "requested") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `This return is ${orderReturn.status} and can no longer be changed`)
    }
    return new StepResponse(undefined)
  }
)

// Merges keys into the return's metadata; compensation puts the previous metadata back.
export const updateReturnMetadataStep = createStep(
  "update-return-metadata",
  async ({ return_id, metadata }: { return_id: string; metadata: ReturnMetadata }, { container }) => {
    const orderModule = container.resolve(Modules.ORDER)
    const current = await orderModule.retrieveReturn(return_id, { select: ["id", "metadata"] })
    const previous = (current.metadata ?? {}) as Record<string, unknown>

    await orderModule.updateReturns([{ selector: { id: return_id }, data: { metadata: { ...previous, ...metadata } } }])

    return new StepResponse(undefined, { return_id, previous })
  },
  async (data, { container }) => {
    if (!data) {
      return
    }
    await container
      .resolve(Modules.ORDER)
      .updateReturns([{ selector: { id: data.return_id }, data: { metadata: data.previous } }])
  }
)

// Medusa only cancels a return whose return shipment is canceled first. Customer-requested returns get
// one from the return shipping option; nothing has been shipped yet, so canceling it is safe.
export const cancelReturnFulfillmentsStep = createStep(
  "cancel-return-fulfillments",
  async (fulfillments: ReviewableReturn["fulfillments"], { container }) => {
    const fulfillmentModule = container.resolve(Modules.FULFILLMENT)
    const open = (fulfillments ?? []).filter((fulfillment) => fulfillment && !fulfillment.canceled_at)

    for (const fulfillment of open) {
      await fulfillmentModule.cancelFulfillment(fulfillment!.id)
    }

    return new StepResponse(undefined)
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
