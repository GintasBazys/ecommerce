import { MedusaContainer } from "@medusajs/framework/types"
import processRestockRequests from "../workflows/process-restock-requests"

export default async function processRestockRequestsJob(container: MedusaContainer) {
  await processRestockRequests(container).run({ input: {} })
}

export const config = { name: "process-restock-requests", schedule: "*/5 * * * *" }
