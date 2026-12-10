import { Modules } from "@medusajs/framework/utils"
import { linkEmailpassIdentityToCustomer } from "../link-customer-identity"

function setup({
  providerIdentities = [{ auth_identity_id: "authid_1" }],
  appMetadata = {} as Record<string, unknown>,
  customers = [{ id: "cus_1" }],
} = {}) {
  const authService = {
    listProviderIdentities: jest.fn().mockResolvedValue(providerIdentities),
    retrieveAuthIdentity: jest.fn().mockResolvedValue({ id: "authid_1", app_metadata: appMetadata }),
    updateAuthIdentities: jest.fn(),
  }
  const customerService = { listCustomers: jest.fn().mockResolvedValue(customers) }
  const container = {
    resolve: (key: string) => (key === Modules.AUTH ? authService : customerService),
  }
  return { authService, customerService, link: () => linkEmailpassIdentityToCustomer(container as never, "ada@example.com") }
}

describe("linkEmailpassIdentityToCustomer", () => {
  it("links an unlinked email login to the customer account with the same email", async () => {
    const { authService, customerService, link } = setup({ appMetadata: { other: "kept" } })

    await expect(link()).resolves.toBe(true)

    expect(authService.listProviderIdentities).toHaveBeenCalledWith(
      { entity_id: "ada@example.com", provider: "emailpass" },
      expect.anything()
    )
    expect(customerService.listCustomers).toHaveBeenCalledWith({ email: "ada@example.com", has_account: true }, expect.anything())
    expect(authService.updateAuthIdentities).toHaveBeenCalledWith({
      id: "authid_1",
      app_metadata: { other: "kept", customer_id: "cus_1" },
    })
  })

  it("leaves a login that already has a customer alone", async () => {
    const { authService, link } = setup({ appMetadata: { customer_id: "cus_other" } })

    await expect(link()).resolves.toBe(false)
    expect(authService.updateAuthIdentities).not.toHaveBeenCalled()
  })

  it("does nothing without an email login or a customer account", async () => {
    const noLogin = setup({ providerIdentities: [] })
    await expect(noLogin.link()).resolves.toBe(false)
    expect(noLogin.authService.updateAuthIdentities).not.toHaveBeenCalled()

    const noCustomer = setup({ customers: [] })
    await expect(noCustomer.link()).resolves.toBe(false)
    expect(noCustomer.authService.updateAuthIdentities).not.toHaveBeenCalled()
  })
})
