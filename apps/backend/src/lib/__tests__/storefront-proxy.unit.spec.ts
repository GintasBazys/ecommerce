import { isStorefrontProxySecretValid, requireStorefrontProxy, STOREFRONT_PROXY_SECRET_HEADER } from "../storefront-proxy"

const run = (headers: Record<string, string> = {}) => {
  const next = jest.fn()
  const json = jest.fn()
  const res = { status: jest.fn(() => ({ json })) }

  requireStorefrontProxy({ headers } as never, res as never, next)

  return { next, status: res.status, json }
}

describe("isStorefrontProxySecretValid", () => {
  it("accepts only the exact secret", () => {
    expect(isStorefrontProxySecretValid("secret-value", "secret-value")).toBe(true)
    expect(isStorefrontProxySecretValid("secret-valuE", "secret-value")).toBe(false)
    expect(isStorefrontProxySecretValid("secret", "secret-value")).toBe(false)
  })

  it("rejects missing values", () => {
    expect(isStorefrontProxySecretValid(undefined, "secret-value")).toBe(false)
    expect(isStorefrontProxySecretValid("", "secret-value")).toBe(false)
    expect(isStorefrontProxySecretValid(["secret-value"], "secret-value")).toBe(false)
    expect(isStorefrontProxySecretValid("secret-value", undefined)).toBe(false)
  })
})

describe("requireStorefrontProxy", () => {
  const env = { ...process.env }

  afterEach(() => {
    process.env = { ...env }
  })

  it("lets requests with the secret through", () => {
    process.env.STOREFRONT_PROXY_SECRET = "secret-value"

    const { next, status } = run({ [STOREFRONT_PROXY_SECRET_HEADER]: "secret-value" })

    expect(next).toHaveBeenCalled()
    expect(status).not.toHaveBeenCalled()
  })

  it("rejects requests without the secret", () => {
    process.env.STOREFRONT_PROXY_SECRET = "secret-value"

    const { next, status } = run({ [STOREFRONT_PROXY_SECRET_HEADER]: "wrong" })

    expect(next).not.toHaveBeenCalled()
    expect(status).toHaveBeenCalledWith(403)
  })

  it("allows everything in development when no secret is set", () => {
    delete process.env.STOREFRONT_PROXY_SECRET
    process.env.NODE_ENV = "development"

    expect(run().next).toHaveBeenCalled()
  })

  it("fails closed in production when no secret is set", () => {
    delete process.env.STOREFRONT_PROXY_SECRET
    process.env.NODE_ENV = "production"

    const { next, status } = run({ [STOREFRONT_PROXY_SECRET_HEADER]: "anything" })

    expect(next).not.toHaveBeenCalled()
    expect(status).toHaveBeenCalledWith(403)
  })
})
