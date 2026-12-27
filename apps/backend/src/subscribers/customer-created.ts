import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { customerEmailLocale } from "../lib/customer-locale"
import { Templates } from "../lib/email"
import { toNotifications } from "../lib/email-query"

// Welcomes customers who signed up (email/password or social login). customer.created also fires for
// customers an admin creates, which have no account, so those get no email. It is written in the
// language the customer signed up in (src/lib/customer-locale.ts).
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

  try {
    const locale = await customerEmailLocale(container, { id: customer.id })
    await container
      .resolve(Modules.NOTIFICATION)
      .createNotifications(
        toNotifications({
          to: customer.email,
          template: Templates.CUSTOMER_WELCOME,
          idempotency_key: `${Templates.CUSTOMER_WELCOME}/${customer.id}`,
          data: { first_name: customer.first_name, locale },
        })
      )
  } catch (error) {
    // The account exists either way; a missed welcome email must not surface as a failed sign-up.
    logger.error(`Could not send the welcome email for customer ${customer.id}`, error as Error)
  }
}

export const config: SubscriberConfig = {
  event: "customer.created",
}
