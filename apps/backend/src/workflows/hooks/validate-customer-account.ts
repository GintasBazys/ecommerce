import { MedusaError, Modules, normalizeString } from "@medusajs/framework/utils"
import { createCustomerAccountWorkflow } from "@medusajs/medusa/core-flows"

// Medusa checks a new customer's email against the login's, but skips the check when the login has no email. Such a
// login could then claim anyone's email, and the owner's password reset would link them to that account
// (src/lib/link-customer-identity.ts).
createCustomerAccountWorkflow.hooks.validate(async ({ input }, { container }) => {
  const { provider_identities = [] } = await container
    .resolve(Modules.AUTH)
    .retrieveAuthIdentity(input.authIdentityId, { relations: ["provider_identities"] })

  // An email/password login has its email as the id; Google and Facebook share it in the metadata.
  const email = input.customerData.email && normalizeString(input.customerData.email)
  const ownsEmail = provider_identities.some(({ entity_id, user_metadata }) =>
    [entity_id, user_metadata?.email].some((value) => typeof value === "string" && normalizeString(value) === email)
  )

  if (!ownsEmail) {
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "The customer's email must match the email of the authenticated identity"
    )
  }
})
