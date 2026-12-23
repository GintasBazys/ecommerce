import { asValue } from "@medusajs/framework/awilix"
import { createMedusaContainer, Modules } from "@medusajs/framework/utils"
import { createCustomerAccountWorkflow } from "@medusajs/medusa/core-flows"

import "../hooks/validate-customer-account"

// Runs Medusa's own workflow, so the test fails if the hook is not attached to it.
function createAccount(providerIdentity: Record<string, unknown>) {
  const customerService = {
    listCustomers: jest.fn().mockResolvedValue([]),
    createCustomers: jest.fn().mockResolvedValue([{ id: "cus_1" }]),
    deleteCustomers: jest.fn(),
  }
  const authIdentity = { id: "authid_1", app_metadata: {}, provider_identities: [providerIdentity] }
  const authService = {
    retrieveAuthIdentity: jest.fn().mockResolvedValue(authIdentity),
    updateAuthIdentities: jest.fn().mockResolvedValue(authIdentity),
  }
  const container = createMedusaContainer()
  container.register({
    [Modules.CUSTOMER]: asValue(customerService),
    [Modules.AUTH]: asValue(authService),
    [Modules.EVENT_BUS]: asValue({ emit: async () => {}, releaseGroupedEvents: async () => {}, clearGroupedEvents: async () => {} }),
    logger: asValue({ error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() }),
  })

  return {
    customerService,
    run: () =>
      createCustomerAccountWorkflow(container).run({
        input: { authIdentityId: "authid_1", customerData: { email: "ada@example.com" } },
      }),
  }
}

describe("customer account creation", () => {
  it.each([
    ["without an email", { provider: "facebook", entity_id: "10987", user_metadata: { name: "Eve" } }],
    ["with another email", { provider: "google", entity_id: "10987", user_metadata: { email: "eve@example.com" } }],
  ])("refuses a login %s", async (_, providerIdentity) => {
    const { customerService, run } = createAccount(providerIdentity)

    // Medusa rethrows a step's error as a plain object, which toThrow does not recognise.
    await expect(run()).rejects.toMatchObject({
      type: "unauthorized",
      message: "The customer's email must match the email of the authenticated identity",
    })
    expect(customerService.createCustomers).not.toHaveBeenCalled()
  })

  it.each([
    ["email/password", { provider: "emailpass", entity_id: "ada@example.com" }],
    ["Google", { provider: "google", entity_id: "10987", user_metadata: { email: "Ada@Example.com" } }],
  ])("creates the customer for %s with the same email", async (_, providerIdentity) => {
    const { customerService, run } = createAccount(providerIdentity)

    await expect(run()).resolves.toMatchObject({ result: { id: "cus_1" } })
    expect(customerService.createCustomers).toHaveBeenCalledTimes(1)
  })
})
