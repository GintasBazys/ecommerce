import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

// The email and password login for `email`, or null when there is none. Its app_metadata says whose it is:
// customer_id for a customer, user_id for an admin.
export const findEmailpassIdentity = async (container: MedusaContainer, email: string) => {
  const authService = container.resolve(Modules.AUTH)
  const [providerIdentity] = await authService.listProviderIdentities(
    { entity_id: email, provider: "emailpass" },
    { select: ["auth_identity_id"] }
  )

  return providerIdentity?.auth_identity_id ? authService.retrieveAuthIdentity(providerIdentity.auth_identity_id) : null
}
