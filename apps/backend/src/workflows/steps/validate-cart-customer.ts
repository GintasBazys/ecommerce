import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

export type ValidateCartCustomerStepInput = {
  cart: { customer_id?: string | null }
  customer_id: string
}

// Refuses to change another customer's cart.
export const validateCartCustomerStep = createStep(
  "validate-cart-customer",
  async ({ cart, customer_id }: ValidateCartCustomerStepInput) => {
    if (cart.customer_id !== customer_id) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Cart does not belong to the authenticated customer")
    }

    return new StepResponse(undefined)
  }
)
