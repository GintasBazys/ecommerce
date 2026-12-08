import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"

// Profile fields the storefront may copy into a new customer after a social sign-in.
const PUBLIC_PROFILE_FIELDS = ["email", "name", "given_name", "family_name", "first_name", "last_name"] as const

// Returns the signed-in social identity's profile. The identity comes from the bearer token
// (see middlewares.ts), never from the request body, so callers can only read their own.
export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const authIdentityId = req.auth_context?.auth_identity_id

  if (!authIdentityId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Unauthorized")
  }

  const authModuleService = req.scope.resolve(Modules.AUTH)
  const authIdentity = await authModuleService.retrieveAuthIdentity(authIdentityId, {
    relations: ["provider_identities"],
  })

  const metadata = authIdentity.provider_identities?.[0]?.user_metadata ?? {}
  const userMetadata = Object.fromEntries(
    PUBLIC_PROFILE_FIELDS.filter((field) => typeof metadata[field] === "string").map((field) => [field, metadata[field]])
  )

  res.json({
    authIdentity: {
      user_metadata: userMetadata,
    },
  })
}
