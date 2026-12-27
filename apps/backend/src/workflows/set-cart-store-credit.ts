import {
  acquireLockStep,
  deleteCartCreditLinesWorkflow,
  refreshCartItemsWorkflow,
  releaseLockStep,
  useQueryGraphStep,
  validateCartStep,
} from "@medusajs/medusa/core-flows"
import type { CartDTO } from "@medusajs/framework/types"
import { createWorkflow, transform, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { addStoreCreditsToCartWorkflow } from "@medusajs/loyalty-plugin/workflows"
import { validateCartCustomerStep } from "./steps/validate-cart-customer"

export type SetCartStoreCreditWorkflowInput = {
  cart_id: string
  customer_id: string
  use: boolean
}

// How the loyalty plugin marks the credit lines it adds for store credit (gift cards have their own mark).
const STORE_CREDIT_REFERENCE = "store-credit"

// Puts as much of the customer's store credit on their cart as its total takes, or takes it off. When a step fails, the
// credit that was on the cart is put back.
//
// The loyalty plugin alone cannot do either: it measures new credit against a total that the credit already on the cart
// has lowered, and refuses a customer whose balance is zero, for example after they spent it on another order.
export const setCartStoreCreditWorkflow = createWorkflow(
  "set-cart-store-credit",
  function (input: SetCartStoreCreditWorkflowInput) {
    acquireLockStep({ key: input.cart_id, timeout: 2, ttl: 10 })

    const { data } = useQueryGraphStep({
      entity: "cart",
      filters: { id: input.cart_id },
      fields: ["id", "customer_id", "completed_at", "credit_lines.id", "credit_lines.reference"],
      options: { throwIfKeyNotFound: true, isList: false },
    })

    // The query's generated type, which only the build sees, lacks the totals that core-flows' cart type asks for.
    const cart = transform({ data }, ({ data }) => data as unknown as CartDTO)

    validateCartCustomerStep({ cart, customer_id: input.customer_id })
    validateCartStep({ cart })

    const creditLineIds = transform({ cart }, ({ cart }) =>
      (cart.credit_lines ?? []).flatMap((line) => (line?.reference === STORE_CREDIT_REFERENCE ? [line.id] : []))
    )

    deleteCartCreditLinesWorkflow.runAsStep({ input: { id: creditLineIds } })

    // Refreshes the cart itself, once the new credit is on it.
    when("use-store-credit", { input }, ({ input }) => input.use).then(() => {
      addStoreCreditsToCartWorkflow.runAsStep({ input: { cart_id: input.cart_id, customer_id: input.customer_id } })
    })

    when("drop-store-credit", { input }, ({ input }) => !input.use).then(() => {
      refreshCartItemsWorkflow.runAsStep({ input: { cart_id: input.cart_id } })
    })

    releaseLockStep({ key: input.cart_id })

    return new WorkflowResponse({ id: input.cart_id })
  }
)
