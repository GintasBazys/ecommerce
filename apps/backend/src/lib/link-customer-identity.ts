import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

import { findEmailpassIdentity } from "./emailpass-identity"

// Links the email/password login for `email` to the customer account with that email, when the login
// has no customer yet. That happens when the account was created through Google or Facebook sign-in
// and someone later registered (or tried to) with the same email and a password.
//
// Call this only once the caller has proved they own the email, as a used password reset link does.
// Linking at registration would let anyone take over an account by registering with its email.
export const linkEmailpassIdentityToCustomer = async (container: MedusaContainer, email: string): Promise<boolean> => {
  const authIdentity = await findEmailpassIdentity(container, email)
  if (!authIdentity || authIdentity.app_metadata?.customer_id) {
    return false
  }

  const customerService = container.resolve(Modules.CUSTOMER)
  const [customer] = await customerService.listCustomers({ email, has_account: true }, { select: ["id"] })
  if (!customer) {
    return false
  }

  await container.resolve(Modules.AUTH).updateAuthIdentities({
    id: authIdentity.id,
    app_metadata: { ...authIdentity.app_metadata, customer_id: customer.id },
  })
  return true
}
