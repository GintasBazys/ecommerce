import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { restockAvailability } from "../../lib/restock-availability"
import ResendNotificationProviderService from "../../modules/resend/service"
import { processRestockRequestsBatch } from "../process-restock-requests"

jest.mock("../../lib/restock-availability", () => ({ restockAvailability: jest.fn() }))
jest.mock("../../modules/resend/service", () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({ sendRestock: mockSendRestock })),
}))

const mockSendRestock = jest.fn()

describe("restock request polling", () => {
  const originalEnv = process.env

  beforeEach(() => {
    jest.clearAllMocks()
    process.env = { ...originalEnv, RESEND_API_KEY: "test", RESEND_FROM_EMAIL: "test@example.com", STOREFRONT_URL: "https://example.com" }
  })

  afterEach(() => { process.env = originalEnv })

  it("rechecks an out-of-stock request at the next cron boundary and sends once stock returns", async () => {
    let now = new Date("2026-12-03T05:20:01Z")
    let nextAttempt: Date | null = null
    let status = "pending"
    const row = { id: "restock_1", email: "test@example.com", variant_id: "variant_1", sales_channel_id: "channel_1", first_send_at: null, payload: null }
    const db = { raw: jest.fn(async (sql: string) => {
      if (sql.includes("with candidates")) {
        if (status !== "pending" || (nextAttempt && nextAttempt > now)) return { rows: [] }
        status = "processing"
        return { rows: [row] }
      }
      if (sql.includes("next_attempt_at")) {
        // Model the database expression so the old `now() + interval '5 minutes'`
        // fails when the next cron tick is one second earlier than eligibility.
        expect(sql).toMatch(/next_attempt_at\s*=\s*date_trunc\('minute', now\(\)\) \+ \(5 - extract\(minute from now\(\)\)::int % 5\) \* interval '1 minute'/)
        nextAttempt = new Date(now)
        nextAttempt.setUTCSeconds(0, 0)
        nextAttempt.setUTCMinutes(nextAttempt.getUTCMinutes() + 5 - nextAttempt.getUTCMinutes() % 5)
        status = "pending"
      } else if (sql.includes("returning id")) {
        return { rows: [{ id: row.id }] }
      } else if (sql.includes("status = 'completed'")) {
        status = "completed"
      }
      return { rows: [] }
    }) }
    const container = { resolve: (key: string) => key === ContainerRegistrationKeys.PG_CONNECTION ? db : { error: jest.fn() } } as any
    jest.mocked(restockAvailability)
      .mockResolvedValueOnce({ eligible: true, available: false } as any)
      .mockResolvedValueOnce({ eligible: true, available: true, variant: { title: "Large", product: { title: "Shirt", handle: "shirt" } } } as any)
    mockSendRestock.mockResolvedValue("provider_1")

    await processRestockRequestsBatch(container)
    expect(status).toBe("pending")
    expect(mockSendRestock).not.toHaveBeenCalled()
    expect(nextAttempt).toEqual(new Date("2026-12-03T05:25:00Z"))

    now = new Date("2026-12-03T05:25:00Z")
    await processRestockRequestsBatch(container)
    expect(restockAvailability).toHaveBeenCalledTimes(2)
    expect(mockSendRestock).toHaveBeenCalledTimes(1)
    expect(mockSendRestock).toHaveBeenCalledWith(row.email, expect.objectContaining({ product_title: "Shirt" }), "restock/restock_1")
    expect(status).toBe("completed")
    expect(ResendNotificationProviderService).toHaveBeenCalled()
  })
})
