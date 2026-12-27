import { asValue } from "@medusajs/framework/awilix"
import { createMedusaContainer, mergeMetadata, Modules } from "@medusajs/framework/utils"
import { createWorkflow, createStep, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { cancelReturnFulfillmentsStep, updateReturnMetadataStep, validateRequestedReturnStep } from "../steps/return-review"

const failStep = createStep("fail", async (message: string) => {
  if (message) {
    throw new Error(message)
  }
  return new StepResponse(undefined)
})

// The first half of declineReturnWorkflow (review-return.ts), with a failing last step.
const failingDecline = createWorkflow("test-failing-decline", function (input: { return_id: string }) {
  updateReturnMetadataStep({ return_id: input.return_id, metadata: { declined_at: "2026-12-02T10:00:00.000Z", decline_reason: "Worn" } })
  cancelReturnFulfillmentsStep([{ id: "ful_1" }, { id: "ful_2", canceled_at: "2026-12-01T10:00:00.000Z" }, null])
  failStep("Cancel failed")
  return new WorkflowResponse(input.return_id)
})

const validate = createWorkflow(
  "test-validate-return",
  function (input: { orderReturn: { id: string; order_id: string; status: string; metadata?: Record<string, unknown> }; order_id?: string }) {
    validateRequestedReturnStep(input)
    return new WorkflowResponse(input.order_id)
  }
)

describe("declining a return", () => {
  it("puts everything back when a later step fails", async () => {
    // As Medusa's order module: new metadata is merged into the old, and an empty string removes a key.
    let metadata: Record<string, unknown> = { decline_reason: "Earlier", note: "Keep" }
    const canceled: Record<string, Date | null> = {}
    const container = createMedusaContainer()
    container.register({
      [Modules.ORDER]: asValue({
        retrieveReturn: async () => ({ id: "return_1", metadata }),
        updateReturns: async ([{ data }]: { data: { metadata: Record<string, unknown> } }[]) => {
          metadata = mergeMetadata(metadata, data.metadata)
        },
      }),
      [Modules.FULFILLMENT]: asValue({
        cancelFulfillment: async (id: string) => {
          canceled[id] = new Date()
        },
        updateFulfillment: async (id: string, data: { canceled_at: null }) => {
          canceled[id] = data.canceled_at
        },
      }),
    })

    await expect(failingDecline(container).run({ input: { return_id: "return_1" } })).rejects.toMatchObject({ message: "Cancel failed" })

    expect(metadata).toEqual({ decline_reason: "Earlier", note: "Keep" })
    expect(canceled).toEqual({ ful_1: null })
  })
})

describe("acting on a requested return", () => {
  const run = (metadata: Record<string, unknown>, order_id?: string) =>
    validate().run({ input: { orderReturn: { id: "return_1", order_id: "order_1", status: "requested", metadata }, order_id } })
  const labelSent = { label_sent_at: "2026-12-02T10:00:00.000Z" }

  it("lets the customer cancel until the label is sent", async () => {
    await expect(run({}, "order_1")).resolves.toBeDefined()
    await expect(run(labelSent, "order_1")).rejects.toMatchObject({ type: "not_allowed", message: expect.stringContaining("label was already sent") })
    await expect(run({}, "order_2")).rejects.toMatchObject({ type: "not_found" })
  })

  it("lets staff send another label or decline after the first label", async () => {
    await expect(run(labelSent)).resolves.toBeDefined()
  })
})
