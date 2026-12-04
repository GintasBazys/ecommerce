import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { randomUUID } from "crypto"
import { restockAvailability } from "../lib/restock-availability"

type Input = { email: string; variant_id: string; sales_channel_id: string; customer_id?: string }
const createRestockStep = createStep("create-restock-request-step", async (input: Input, { container }) => {
  const availability = await restockAvailability(container, input.variant_id, input.sales_channel_id)
  if (!availability.eligible) throw new MedusaError(MedusaError.Types.INVALID_DATA, "This variant is not eligible for restock alerts.")
  if (availability.available) throw new MedusaError(MedusaError.Types.CONFLICT, "This variant is now available. Please refresh the product page.")
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  await db.raw(`insert into restock_request (id, email, variant_id, sales_channel_id, customer_id) values (?, ?, ?, ?, ?) on conflict (email, variant_id, sales_channel_id) where deleted_at is null and status in ('pending', 'processing', 'review') do nothing`,
    [`restock_${randomUUID()}`, input.email.trim().toLowerCase(), input.variant_id, input.sales_channel_id, input.customer_id ?? null])
  return new StepResponse({ success: true })
})

export default createWorkflow("create-restock-request", function (input: Input) {
  return new WorkflowResponse(createRestockStep(input))
})
