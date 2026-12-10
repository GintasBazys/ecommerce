import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { type CustomerWelcomeEmailProps, getEmailLinks, Templates } from "../lib/email"
import { getStorefrontUrl } from "../lib/storefront-url"

// Welcomes customers who signed up (email/password or social login). customer.created also fires for
// customers an admin creates, which have no account, so those get no email.
export default async function customerCreatedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const { data: customers } = await query.graph({
    entity: "customer",
    fields: ["id", "email", "first_name", "has_account"],
    filters: { id: data.id },
  })
  const customer = customers[0]

  if (!customer?.has_account || !customer.email) {
    return
  }

  const config = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE)
  const links = getEmailLinks(getStorefrontUrl(config.admin?.storefrontUrl))

  try {
    await container.resolve(Modules.NOTIFICATION).createNotifications({
      to: customer.email,
      channel: "email",
      template: Templates.CUSTOMER_WELCOME,
      data: {
        first_name: customer.first_name,
        shop_url: links.shop,
        account_url: links.account,
      } satisfies CustomerWelcomeEmailProps,
    })
  } catch (error) {
    // The account exists either way; a missed welcome email must not surface as a failed sign-up.
    logger.error(`Could not send the welcome email for customer ${customer.id}`, error as Error)
  }
}

export const config: SubscriberConfig = {
  event: "customer.created",
}
