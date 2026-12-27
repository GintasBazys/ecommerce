import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

export type ValidateStoreCreditCartStepInput = {
  cart: { customer_id?: string | null; completed_at?: string | Date | null }
  customer_id: string
}

// Only the customer whose store credit is on the cart may take it off, and only until the cart is an order.
export const validateStoreCreditCartStep = createStep(
  "validate-store-credit-cart",
  async ({ cart, customer_id }: ValidateStoreCreditCartStepInput) => {
    if (cart.customer_id !== customer_id) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Cart does not belong to the authenticated customer"
      )
    }

    if (cart.completed_at) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Cart is already completed")
    }

    return new StepResponse(undefined)
  }
)
