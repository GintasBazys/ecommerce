import { ContainerRegistrationKeys, Modules, serializeError } from "@medusajs/framework/utils"
import { creditAccountsWorkflow, debitAccountsWorkflow } from "@medusajs/loyalty-plugin/workflows"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { orderGiftCardAccounts } from "../../lib/canceled-order-gift-cards"
import { creditToReturn } from "../../lib/canceled-order-credit"
import "../hooks/order-canceled"

jest.mock("@medusajs/loyalty-plugin/workflows", () => ({ creditAccountsWorkflow: jest.fn(), debitAccountsWorkflow: jest.fn() }))
jest.mock("@medusajs/medusa/core-flows", () => ({ cancelOrderWorkflow: { hooks: { orderCanceled: jest.fn() } } }))
jest.mock("../../lib/canceled-order-credit", () => ({ creditToReturn: jest.fn(), ORDER_CANCELED_REFERENCE: "order-canceled" }))
jest.mock("../../lib/canceled-order-gift-cards", () => ({ orderGiftCardAccounts: jest.fn() }))

describe("gift cards and store credit after an order is cancelled", () => {
  const debit = jest.fn()
  const logger = { error: jest.fn() }
  const services: Record<string, unknown> = {
    [ContainerRegistrationKeys.LOGGER]: logger,
    [Modules.LOCKING]: { execute: (_key: string, job: () => Promise<unknown>) => job() },
  }
  const container = { resolve: (key: string) => services[key] }
  const run = async () => {
    const [handler] = jest.mocked(cancelOrderWorkflow.hooks.orderCanceled).mock.calls[0]
    return await handler({ order: { id: "order_1" } } as never, { container } as never)
  }

  beforeEach(() => {
    logger.error.mockClear()
    jest.mocked(creditToReturn).mockResolvedValue([])
    jest.mocked(orderGiftCardAccounts).mockResolvedValue([])
  })

  it("still empties the bought cards when the credit used can't be given back, and reports it", async () => {
    jest.mocked(creditToReturn).mockResolvedValue([{ account_id: "acc_9", amount: 10 }])
    jest.mocked(creditAccountsWorkflow).mockReturnValue({ run: jest.fn().mockRejectedValue(serializeError(new Error("Account not found"))) } as never)

    await expect(run()).resolves.toBeDefined()

    expect(logger.error).toHaveBeenCalledTimes(1)
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining("could not be given back"), expect.objectContaining({ message: "Account not found" }))
    expect(orderGiftCardAccounts).toHaveBeenCalledWith(container, "order_1")
  })

  it("reports bought cards that can't be read, without undoing the cancel", async () => {
    jest.mocked(orderGiftCardAccounts).mockRejectedValue(new Error("Connection lost"))

    await expect(run()).resolves.toBeDefined()

    expect(logger.error).toHaveBeenCalledWith(expect.stringMatching(/order_1.*may still work/), expect.objectContaining({ message: "Connection lost" }))
  })

  it("empties the bought cards one by one, and one that can't be is reported without undoing the cancel", async () => {
    jest.mocked(debitAccountsWorkflow).mockReturnValue({ run: debit } as never)
    jest.mocked(orderGiftCardAccounts).mockResolvedValue([
      { gift_card_id: "gcard_1", account_id: "acc_1", balance: 25, used: false },
      { gift_card_id: "gcard_2", account_id: "acc_2", balance: 50, used: false },
      { gift_card_id: "gcard_3", account_id: "acc_3", balance: 0, used: true },
    ])
    // Spent between the read and the debit. Failed workflows throw a plain copy of the error.
    debit.mockRejectedValueOnce(serializeError(new Error("Insufficient balance"))).mockResolvedValueOnce({})

    await expect(run()).resolves.toBeDefined()

    expect(debit.mock.calls.map(([{ input }]) => [input[0].account_id, input[0].amount])).toEqual([["acc_1", 25], ["acc_2", 50]])
    expect(logger.error).toHaveBeenCalledWith(expect.stringMatching(/order_1.*gcard_1/), expect.objectContaining({ message: "Insufficient balance" }))
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining("gcard_3 had already been used"))
    expect(logger.error).toHaveBeenCalledTimes(2)
  })
})
