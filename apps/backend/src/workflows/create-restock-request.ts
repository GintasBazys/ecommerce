import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"
import { MedusaContainer } from "@medusajs/framework/types"
import { getRestockVariants } from "../lib/restock-availability"
import { RESTOCK_MODULE } from "../modules/restock"
import RestockModuleService, { NewRestockRequest } from "../modules/restock/service"

export async function createRestockRequest(container: MedusaContainer, input: NewRestockRequest): Promise<boolean> {
  const variant = (await getRestockVariants(container, input.sales_channel_id, [input.variant_id])).get(input.variant_id)
  if (!variant) throw new MedusaError(MedusaError.Types.INVALID_DATA, "This variant is not eligible for restock alerts.")
  if (variant.available) throw new MedusaError(MedusaError.Types.CONFLICT, "This variant is now available. Please refresh the product page.")
  const restock: RestockModuleService = container.resolve(RESTOCK_MODULE)
  return await restock.createPendingRequest(input)
}

const createRestockRequestStep = createStep("create-restock-request-step", async (input: NewRestockRequest, { container }) => {
  return new StepResponse(await createRestockRequest(container, input))
})

export default createWorkflow("create-restock-request", function (input: NewRestockRequest) {
  return new WorkflowResponse(createRestockRequestStep(input))
})
