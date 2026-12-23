import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createCustomerAccountWorkflow } from "@medusajs/medusa/core-flows"

import { identityHasEmail } from "../../lib/identity-email"

// Medusa checks a new customer's email against the login's, but skips the check when the login has no email. Such a
// login could then claim anyone's email, and the owner's password reset would link them to that account
// (src/lib/link-customer-identity.ts).
createCustomerAccountWorkflow.hooks.validate(async ({ input }, { container }) => {
  if (!input.authIdentityId) {
    return
  }

  const authIdentity = await container
    .resolve(Modules.AUTH)
    .retrieveAuthIdentity(input.authIdentityId, { relations: ["provider_identities"] })

  if (!identityHasEmail(authIdentity.provider_identities, input.customerData.email ?? "")) {
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "The customer's email must match the email of the authenticated identity"
    )
  }
})
