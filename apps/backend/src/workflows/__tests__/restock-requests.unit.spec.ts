import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { MedusaContainer } from "@medusajs/framework/types"
import { getRestockVariants, RestockVariant } from "../../lib/restock-availability"
import { RESTOCK_MODULE } from "../../modules/restock"
import { ResendError } from "../../modules/resend/client"
import { ClaimedRestockRequest } from "../../modules/restock/service"
import { createRestockRequest } from "../create-restock-request"
import { processRestockRequestsBatch } from "../process-restock-requests"

jest.mock("../../lib/restock-availability", () => ({ getRestockVariants: jest.fn() }))
jest.mock("@medusajs/framework/utils", () => ({
  ...jest.requireActual("@medusajs/framework/utils"),
  applyTranslations: (input: unknown) => mockApplyTranslations(input),
}))
jest.mock("../../modules/resend/service", () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({ sendRestock: mockSendRestock })),
}))

const mockSendRestock = jest.fn()
const mockApplyTranslations = jest.fn()

const shirt = (available: boolean): RestockVariant => ({ id: "variant_1", title: "Large", product: { id: "prod_1", title: "Shirt", handle: "shirt" }, available })
const claim = (overrides: Partial<ClaimedRestockRequest> = {}): ClaimedRestockRequest => ({
  id: "restock_1", email: "test@example.com", variant_id: "variant_1", sales_channel_id: "channel_1", locale: null, first_send_at: null, payload: null, ...overrides,
})

function setup() {
  const restock = {
    createPendingRequest: jest.fn(),
    listDueTargets: jest.fn().mockResolvedValue([{ variant_id: "variant_1", sales_channel_id: "channel_1" }]),
    claimDueRequests: jest.fn().mockResolvedValue([claim()]),
    prepareSend: jest.fn().mockResolvedValue(true),
    markCompleted: jest.fn(),
    markForReview: jest.fn(),
    scheduleRetry: jest.fn(),
  }
  const logger = { error: jest.fn() }
  const container = {
    resolve: (key: string) => key === RESTOCK_MODULE ? restock : key === ContainerRegistrationKeys.LOGGER ? logger : undefined,
  } as unknown as MedusaContainer
  return { restock, logger, container }
}

describe("processRestockRequestsBatch", () => {
  const originalEnv = process.env

  beforeEach(() => {
    jest.clearAllMocks()
    process.env = { ...originalEnv, RESEND_API_KEY: "test", RESEND_FROM_EMAIL: "test@example.com", STOREFRONT_URL: "https://example.com" }
  })

  afterEach(() => { process.env = originalEnv })

  it("leaves requests for unavailable variants unclaimed", async () => {
    const { restock, container } = setup()
    jest.mocked(getRestockVariants).mockResolvedValue(new Map([["variant_1", shirt(false)]]))
    expect(await processRestockRequestsBatch(container)).toEqual({ claimed: 0 })
    expect(restock.claimDueRequests).not.toHaveBeenCalled()
    expect(mockSendRestock).not.toHaveBeenCalled()
  })

  it("claims only available targets, records the message before sending and completes the request", async () => {
    const { restock, container } = setup()
    restock.listDueTargets.mockResolvedValue([
      { variant_id: "variant_1", sales_channel_id: "channel_1" },
      { variant_id: "variant_2", sales_channel_id: "channel_1" },
    ])
    jest.mocked(getRestockVariants).mockResolvedValue(new Map([["variant_1", shirt(true)], ["variant_2", { ...shirt(false), id: "variant_2" }]]))
    mockSendRestock.mockResolvedValue("provider_1")

    expect(await processRestockRequestsBatch(container)).toEqual({ claimed: 1 })
    expect(getRestockVariants).toHaveBeenCalledWith(container, "channel_1", ["variant_1", "variant_2"])
    const [targets, token] = restock.claimDueRequests.mock.calls[0]
    expect(targets).toEqual([{ variant_id: "variant_1", sales_channel_id: "channel_1" }])
    const payload = { product_title: "Shirt", variant_title: "Large", product_url: "https://example.com/product/shirt?variant=variant_1", locale: "en" }
    expect(restock.prepareSend).toHaveBeenCalledWith("restock_1", token, payload)
    expect(restock.prepareSend.mock.invocationCallOrder[0]).toBeLessThan(mockSendRestock.mock.invocationCallOrder[0])
    expect(mockSendRestock).toHaveBeenCalledWith("test@example.com", payload, "restock/restock_1")
    expect(restock.markCompleted).toHaveBeenCalledWith("restock_1", token, "provider_1")
  })

  it("writes the email in the language the alert was requested in", async () => {
    const { restock, container } = setup()
    restock.claimDueRequests.mockResolvedValue([claim({ locale: "lt-LT" })])
    jest.mocked(getRestockVariants).mockResolvedValue(new Map([["variant_1", shirt(true)]]))
    mockApplyTranslations.mockImplementation(async ({ objects }: { objects: { title: string; product: { title: string } }[] }) => {
      objects[0].title = "Didelis"
      objects[0].product.title = "Marškiniai"
    })
    mockSendRestock.mockResolvedValue("provider_1")

    await processRestockRequestsBatch(container)

    expect(mockApplyTranslations).toHaveBeenCalledWith(expect.objectContaining({ localeCode: "lt-LT" }))
    expect(mockSendRestock).toHaveBeenCalledWith(
      "test@example.com",
      { product_title: "Marškiniai", variant_title: "Didelis", product_url: "https://example.com/lt/preke/shirt?variant=variant_1", locale: "lt" },
      "restock/restock_1"
    )
  })

  it("looks up availability once per sales channel and claims only that channel's available targets", async () => {
    const { restock, container } = setup()
    restock.listDueTargets.mockResolvedValue([
      { variant_id: "variant_1", sales_channel_id: "channel_1" },
      { variant_id: "variant_1", sales_channel_id: "channel_2" },
    ])
    jest.mocked(getRestockVariants).mockImplementation(async (_, salesChannelId) =>
      new Map([["variant_1", shirt(salesChannelId === "channel_2")]]))

    await processRestockRequestsBatch(container)
    expect(getRestockVariants).toHaveBeenCalledTimes(2)
    expect(getRestockVariants).toHaveBeenCalledWith(container, "channel_1", ["variant_1"])
    expect(getRestockVariants).toHaveBeenCalledWith(container, "channel_2", ["variant_1"])
    expect(restock.claimDueRequests.mock.calls[0][0]).toEqual([{ variant_id: "variant_1", sales_channel_id: "channel_2" }])
  })

  it("resends the recorded payload on retry and schedules another retry when the send fails", async () => {
    const { restock, container } = setup()
    const payload = { product_title: "Old title", variant_title: "Large", product_url: "https://example.com/product/old" }
    restock.claimDueRequests.mockResolvedValue([claim({ first_send_at: new Date(), payload })])
    jest.mocked(getRestockVariants).mockResolvedValue(new Map([["variant_1", shirt(true)]]))
    mockSendRestock.mockRejectedValue(new Error("Restock email was not confirmed by Resend"))

    await processRestockRequestsBatch(container)
    expect(mockSendRestock).toHaveBeenCalledWith("test@example.com", payload, "restock/restock_1")
    expect(restock.markCompleted).not.toHaveBeenCalled()
    expect(restock.scheduleRetry).toHaveBeenCalledWith("restock_1", expect.any(String), false)
  })

  it("starts over after a definite refusal, unless an earlier attempt may have gone through", async () => {
    const { restock, container } = setup()
    jest.mocked(getRestockVariants).mockResolvedValue(new Map([["variant_1", shirt(true)]]))
    mockSendRestock.mockRejectedValue(new ResendError({ statusCode: 422, name: "validation_error", message: "Refused" }))

    await processRestockRequestsBatch(container)
    expect(restock.scheduleRetry).toHaveBeenLastCalledWith("restock_1", expect.any(String), true)

    restock.claimDueRequests.mockResolvedValue([claim({ first_send_at: new Date() })])
    await processRestockRequestsBatch(container)
    expect(restock.scheduleRetry).toHaveBeenLastCalledWith("restock_1", expect.any(String), false)

    restock.claimDueRequests.mockResolvedValue([claim()])
    mockSendRestock.mockRejectedValue(new ResendError({ statusCode: null, name: "application_error", message: "No answer" }))
    await processRestockRequestsBatch(container)
    expect(restock.scheduleRetry).toHaveBeenLastCalledWith("restock_1", expect.any(String), false)
  })

  it("does not send when the lease was lost before the send was recorded", async () => {
    const { restock, container } = setup()
    restock.prepareSend.mockResolvedValue(false)
    jest.mocked(getRestockVariants).mockResolvedValue(new Map([["variant_1", shirt(true)]]))

    await processRestockRequestsBatch(container)
    expect(mockSendRestock).not.toHaveBeenCalled()
    expect(restock.markCompleted).not.toHaveBeenCalled()
  })

  it("holds an uncertain send for review before the provider idempotency window expires", async () => {
    const { restock, container } = setup()
    restock.claimDueRequests.mockResolvedValue([claim({ first_send_at: new Date(Date.now() - 23 * 60 * 60 * 1000) })])
    jest.mocked(getRestockVariants).mockResolvedValue(new Map([["variant_1", shirt(true)]]))

    await processRestockRequestsBatch(container)
    expect(restock.markForReview).toHaveBeenCalledWith("restock_1", expect.any(String))
    expect(mockSendRestock).not.toHaveBeenCalled()
  })

  it("fails before claiming anything when email delivery is not configured", async () => {
    const { restock, container } = setup()
    delete process.env.STOREFRONT_URL
    delete process.env.STORE_CORS
    await expect(processRestockRequestsBatch(container)).rejects.toThrow("STOREFRONT_URL")
    expect(restock.listDueTargets).not.toHaveBeenCalled()
  })
})

describe("createRestockRequest", () => {
  const input = { email: "test@example.com", variant_id: "variant_1", sales_channel_id: "channel_1" }
  const run = (container: MedusaContainer) => createRestockRequest(container, input)

  it("stores a request for a sold-out variant", async () => {
    const { restock, container } = setup()
    restock.createPendingRequest.mockResolvedValue(true)
    jest.mocked(getRestockVariants).mockResolvedValue(new Map([["variant_1", shirt(false)]]))
    expect(await run(container)).toBe(true)
    expect(restock.createPendingRequest).toHaveBeenCalledWith(input)
  })

  it("rejects ineligible and already available variants without storing them", async () => {
    const { restock, container } = setup()
    jest.mocked(getRestockVariants).mockResolvedValueOnce(new Map())
    await expect(run(container)).rejects.toMatchObject({ type: MedusaError.Types.INVALID_DATA })
    jest.mocked(getRestockVariants).mockResolvedValueOnce(new Map([["variant_1", shirt(true)]]))
    await expect(run(container)).rejects.toMatchObject({ type: MedusaError.Types.CONFLICT })
    expect(restock.createPendingRequest).not.toHaveBeenCalled()
  })
})
