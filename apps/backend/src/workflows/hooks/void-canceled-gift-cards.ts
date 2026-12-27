import { ContainerRegistrationKeys, MathBN } from "@medusajs/framework/utils"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { debitAccountsWorkflow } from "@medusajs/loyalty-plugin/workflows"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { orderGiftCardAccounts } from "../../lib/canceled-order-gift-cards"

// Empties the gift cards bought on a cancelled order, whose payment was just refunded.
cancelOrderWorkflow.hooks.orderCanceled(async ({ order }, { container }) => {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const accounts = await orderGiftCardAccounts(container, order.id)

  // The admin route refuses to cancel in this case, so the card was used while the order was being cancelled, or the
  // order was cancelled by other code.
  for (const { gift_card_id } of accounts.filter((account) => account.used)) {
    logger.error(`Order ${order.id} was cancelled and refunded, but its gift card ${gift_card_id} had already been used.`)
  }

  const input = accounts
    .filter(({ balance }) => MathBN.gt(balance, 0))
    .map(({ account_id, balance }) => ({
      account_id,
      amount: MathBN.convert(balance).toNumber(),
      reference: "order-canceled",
      reference_id: order.id,
      note: "The order this gift card was bought on was cancelled",
    }))
  if (input.length) {
    await debitAccountsWorkflow(container).run({ input })
  }

  return new StepResponse(undefined)
})
