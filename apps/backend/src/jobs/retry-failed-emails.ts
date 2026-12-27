import { MedusaContainer } from "@medusajs/framework/types"
import { retryFailedEmailsWorkflow } from "../workflows/retry-failed-emails"

export default async function retryFailedEmailsJob(container: MedusaContainer) {
  await retryFailedEmailsWorkflow(container).run({ input: {} })
}

export const config = { name: "retry-failed-emails", schedule: "*/5 * * * *" }
