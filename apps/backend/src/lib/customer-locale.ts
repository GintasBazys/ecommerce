import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { type EmailLocale, toEmailLocale } from "./email-text"

// The key in a customer's metadata holding the Medusa locale ("lt-LT") they signed up in. The storefront
// sets it when it creates the customer (email/password and social sign-up).
export const CUSTOMER_LOCALE_METADATA_KEY = "locale"

type CustomerRecord = { id: string; metadata?: Record<string, unknown> | null }

// The language to email a customer in: the one they signed up in, else the one of their latest order,
// else English. Customers are found by id or, for a password reset, by email.
export async function customerEmailLocale(
  container: MedusaContainer,
  customer: { id: string } | { email: string }
): Promise<EmailLocale> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "customer",
    fields: ["id", "metadata"],
    filters: "id" in customer ? { id: customer.id } : { email: customer.email, has_account: true },
  })
  const record = (data as CustomerRecord[])[0]
  if (!record) {
    return "en"
  }

  const saved = record.metadata?.[CUSTOMER_LOCALE_METADATA_KEY]
  if (typeof saved === "string" && saved.trim()) {
    return toEmailLocale(saved)
  }

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["locale", "created_at"],
    filters: { customer_id: record.id },
    pagination: { take: 1, order: { created_at: "DESC" } },
  })
  return toEmailLocale((orders as { locale?: string | null }[])[0]?.locale)
}
