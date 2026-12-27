import {
  acquireLockStep,
  deleteCartCreditLinesWorkflow,
  refreshCartItemsWorkflow,
  releaseLockStep,
  useQueryGraphStep,
  validateCartStep,
} from "@medusajs/medusa/core-flows"
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { validateCartCustomerStep } from "./steps/validate-cart-customer"

export type RemoveStoreCreditsFromCartWorkflowInput = {
  cart_id: string
  customer_id: string
}

// How the loyalty plugin marks the credit lines it adds for store credit (gift cards have their own mark).
const STORE_CREDIT_REFERENCE = "store-credit"

// Takes store credit off a cart. The loyalty plugin does this only through its route for adding credit, which refuses
// a customer whose balance is zero, for example after they spent it on another order.
export const removeStoreCreditsFromCartWorkflow = createWorkflow(
  "remove-store-credits-from-cart",
  function (input: RemoveStoreCreditsFromCartWorkflowInput) {
    acquireLockStep({ key: input.cart_id, timeout: 2, ttl: 10 })

    const { data: cart } = useQueryGraphStep({
      entity: "cart",
      filters: { id: input.cart_id },
      fields: ["id", "customer_id", "completed_at", "credit_lines.id", "credit_lines.reference"],
      options: { throwIfKeyNotFound: true, isList: false },
    })

    validateCartCustomerStep({ cart, customer_id: input.customer_id })
    validateCartStep({ cart })

    const creditLineIds = transform({ cart }, ({ cart }) =>
      (cart.credit_lines ?? []).flatMap((line: { id: string; reference?: string | null } | null) => (line?.reference === STORE_CREDIT_REFERENCE ? [line.id] : []))
    )

    deleteCartCreditLinesWorkflow.runAsStep({ input: { id: creditLineIds } })
    refreshCartItemsWorkflow.runAsStep({ input: { cart_id: input.cart_id } })

    releaseLockStep({ key: input.cart_id })

    return new WorkflowResponse({ id: input.cart_id })
  }
)
