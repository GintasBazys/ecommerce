import type { ProviderIdentityDTO } from "@medusajs/framework/types"
import { isString, normalizeString } from "@medusajs/framework/utils"

// Whether one of a login's provider identities carries `email`: as its id (email/password) or as the email the
// provider shared (Google, Facebook).
export const identityHasEmail = (
  providerIdentities: Pick<ProviderIdentityDTO, "entity_id" | "user_metadata">[] | undefined,
  email: string
): boolean => {
  const expected = normalizeString(email)
  if (!expected) {
    return false
  }

  return (providerIdentities ?? []).some(({ entity_id, user_metadata }) =>
    [entity_id, user_metadata?.email].some((value) => isString(value) && normalizeString(value) === expected)
  )
}
