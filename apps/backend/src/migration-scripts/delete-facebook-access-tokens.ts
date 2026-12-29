import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

// `medusa db:migrate` runs this once. Facebook logins used to be saved with their access token, which nothing reads and
// which a leaked database or backup would expose.
export default async function deleteFacebookAccessTokens({ container }: ExecArgs) {
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const { rowCount } = await knex.raw(
    `update provider_identity set provider_metadata = provider_metadata - 'access_token', updated_at = now()
     where provider = 'facebook' and provider_metadata ->> 'access_token' is not null`
  )

  container.resolve(ContainerRegistrationKeys.LOGGER).info(`Deleted ${rowCount} stored Facebook access tokens`)
}
