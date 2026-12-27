import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

export type ValidateCartCustomerStepInput = {
  cart: { customer_id?: string | null; completed_at?: string | Date | null }
  customer_id: string
}

// Refuses to change another customer's cart, or one that is an order already.
export const validateCartCustomerStep = createStep(
  "validate-cart-customer",
  async ({ cart, customer_id }: ValidateCartCustomerStepInput) => {
    if (cart.customer_id !== customer_id) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Cart does not belong to the authenticated customer")
    }

    if (cart.completed_at) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Cart is already completed")
    }

    return new StepResponse(undefined)
  }
)
