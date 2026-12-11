import deliveryCreatedHandler, { config as deliveryConfig } from "../delivery-created"
import orderCanceledHandler, { config as canceledConfig } from "../order-canceled"
import orderFulfillmentCreatedHandler, { config as fulfillmentConfig } from "../order-fulfillment-created"
import shipmentCreatedHandler, { config as shipmentConfig } from "../shipment-created"
import { sendFulfillmentNotificationWorkflow } from "../../workflows/send-fulfillment-notification"
import { sendOrderCanceledNotificationWorkflow } from "../../workflows/send-order-canceled-notification"

jest.mock("../../workflows/send-fulfillment-notification", () => ({ sendFulfillmentNotificationWorkflow: jest.fn() }))
jest.mock("../../workflows/send-order-canceled-notification", () => ({ sendOrderCanceledNotificationWorkflow: jest.fn() }))

const run = jest.fn()
const container = {}
const call = (handler: (args: never) => Promise<void>, data: Record<string, unknown>) =>
  handler({ event: { data }, container } as never)

beforeEach(() => {
  run.mockReset()
  jest.mocked(sendFulfillmentNotificationWorkflow).mockReturnValue({ run } as never)
  jest.mocked(sendOrderCanceledNotificationWorkflow).mockReturnValue({ run } as never)
})

describe("order lifecycle email subscribers", () => {
  it("listen to Medusa's fulfillment, shipment, delivery and cancel events", () => {
    expect(fulfillmentConfig.event).toBe("order.fulfillment_created")
    expect(shipmentConfig.event).toBe("shipment.created")
    expect(deliveryConfig.event).toBe("delivery.created")
    expect(canceledConfig.event).toBe("order.canceled")
  })

  it.each([
    [orderFulfillmentCreatedHandler, { order_id: "order_1", fulfillment_id: "ful_1", no_notification: false }, "order-fulfilled"],
    [shipmentCreatedHandler, { id: "ful_1", no_notification: false }, "order-shipped"],
    [deliveryCreatedHandler, { id: "ful_1" }, "order-delivered"],
  ] as const)("emails the customer about the fulfillment (%#)", async (handler, data, template) => {
    await call(handler, data)

    expect(sendFulfillmentNotificationWorkflow).toHaveBeenCalledWith(container)
    expect(run).toHaveBeenCalledWith({ input: expect.objectContaining({ fulfillment_id: "ful_1", template }) })
  })

  it.each([
    [orderFulfillmentCreatedHandler, { order_id: "order_1", fulfillment_id: "ful_1", no_notification: true }],
    [shipmentCreatedHandler, { id: "ful_1", no_notification: true }],
    [deliveryCreatedHandler, { id: "ful_1", no_notification: true }],
  ] as const)("sends nothing when the admin turned notifications off (%#)", async (handler, data) => {
    await call(handler, data)

    expect(run).not.toHaveBeenCalled()
  })

  it("emails the customer when an order is cancelled", async () => {
    await call(orderCanceledHandler, { id: "order_1" })

    expect(run).toHaveBeenCalledWith({ input: { id: "order_1" } })
  })
})
