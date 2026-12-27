import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { creditAccountsWorkflow, debitAccountsWorkflow } from "@medusajs/loyalty-plugin/workflows"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { creditToReturn, ORDER_CANCELED_REFERENCE } from "../../lib/canceled-order-credit"
import { orderGiftCardAccounts } from "../../lib/canceled-order-gift-cards"
import { asError } from "../../lib/error-reporting"

// Settles gift cards and store credit after a cancel. The payment was just refunded and that can't be undone, so nothing
// here may fail the cancel around it: what goes wrong is logged for staff to put right.
cancelOrderWorkflow.hooks.orderCanceled(async ({ order }, { container }) => {
  await returnCredit(container, order.id)
  await emptyGiftCards(container, order.id)
  return new StepResponse(undefined)
})

// Gives back the credit the order was paid with. The lock and what creditToReturn finds make that once per order.
async function returnCredit(container: MedusaContainer, orderId: string) {
  try {
    await container.resolve(Modules.LOCKING).execute(`${ORDER_CANCELED_REFERENCE}:${orderId}`, async () => {
      const credits = await creditToReturn(container, orderId)
      if (credits.length) {
        // One call, so that either every account gets its credit or none does.
        await creditAccountsWorkflow(container).run({
          input: credits.map((credit) => ({
            ...credit,
            reference: ORDER_CANCELED_REFERENCE,
            reference_id: orderId,
            note: "The order paid with this credit was cancelled",
          })),
        })
      }
    })
  } catch (error) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`Order ${orderId} was cancelled, but the gift card or store credit it was paid with could not be given back`, asError(error))
  }
}

// Empties the gift cards bought on the order.
async function emptyGiftCards(container: MedusaContainer, orderId: string) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const accounts = await orderGiftCardAccounts(container, orderId)

  // The admin route refuses to cancel in this case, so the card was used while the order was being cancelled, or the
  // order was cancelled by other code.
  for (const { gift_card_id } of accounts.filter((account) => account.used)) {
    logger.error(`Order ${orderId} was cancelled and refunded, but its gift card ${gift_card_id} had already been used.`)
  }

  for (const { gift_card_id, account_id, balance } of accounts.filter((account) => account.balance > 0)) {
    try {
      await debitAccountsWorkflow(container).run({
        input: [
          {
            account_id,
            amount: balance,
            reference: ORDER_CANCELED_REFERENCE,
            reference_id: orderId,
            note: "The order this gift card was bought on was cancelled",
          },
        ],
      })
    } catch (error) {
      logger.error(`Order ${orderId} was cancelled and refunded, but its gift card ${gift_card_id} could not be emptied and may still work`, asError(error))
    }
  }
}
