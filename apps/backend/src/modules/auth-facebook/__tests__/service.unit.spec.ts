import FacebookAuthProviderService from "../service"

const options = { clientId: "client", clientSecret: "secret" }

function setup() {
  const states = new Map<string, Record<string, unknown>>()
  const identities = {
    setState: jest.fn(async (key: string, value: Record<string, unknown>) => void states.set(key, value)),
    // Like the Auth Module, a state can be read once.
    getState: jest.fn(async (key: string) => {
      const value = states.get(key) ?? null
      states.delete(key)
      return value
    }),
    retrieve: jest.fn(async () => ({ id: "authid_1" })),
    create: jest.fn(),
  }
  const provider = new FacebookAuthProviderService({}, options)
  return { provider, identities, service: identities as never }
}

describe("Facebook auth provider", () => {
  const fetchMock = jest.fn()

  beforeEach(() => {
    fetchMock.mockReset()
    global.fetch = fetchMock as never
  })

  it("saves the callback URL under the state it sends to Facebook", async () => {
    const { provider, identities, service } = setup()

    const result = await provider.authenticate({ body: { callback_url: "https://shop.example.com/register/social" } } as never, service)

    const state = new URL(result.location!).searchParams.get("state")!
    expect(state).toMatch(/^[0-9a-f]{64}$/)
    expect(identities.setState).toHaveBeenCalledWith(state, { callbackUrl: "https://shop.example.com/register/social" }, 600)
  })

  it.each([
    ["without a state", { code: "abc" }],
    ["with a state it did not issue", { code: "abc", state: "unknown" }],
  ])("refuses a callback %s before contacting Facebook", async (_, query) => {
    const { provider, service } = setup()

    const result = await provider.validateCallback({ query } as never, service)

    expect(result).toEqual({ success: false, error: "No state provided, or session expired" })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("completes a sign-in once per state", async () => {
    const { provider, service } = setup()
    const started = await provider.authenticate({ body: { callback_url: "https://shop.example.com/register/social" } } as never, service)
    const state = new URL(started.location!).searchParams.get("state")!
    fetchMock
      .mockResolvedValueOnce({ ok: true, json: async () => ({ access_token: "token" }) })
      .mockResolvedValueOnce({ json: async () => ({ id: "fb_1", email: "a@example.com" }) })

    const first = await provider.validateCallback({ query: { code: "abc", state } } as never, service)
    const second = await provider.validateCallback({ query: { code: "abc", state } } as never, service)

    expect(first).toEqual({ success: true, authIdentity: { id: "authid_1" } })
    expect(String(fetchMock.mock.calls[0][0])).toContain(`redirect_uri=${encodeURIComponent("https://shop.example.com/register/social")}`)
    expect(second.success).toBe(false)
  })

  it("doesn't store the access token with a new login", async () => {
    const { provider, identities, service } = setup()
    const started = await provider.authenticate({ body: { callback_url: "https://shop.example.com/register/social" } } as never, service)
    const state = new URL(started.location!).searchParams.get("state")!
    identities.retrieve.mockRejectedValueOnce(new Error("not found"))
    fetchMock
      .mockResolvedValueOnce({ ok: true, json: async () => ({ access_token: "facebook-token" }) })
      .mockResolvedValueOnce({ json: async () => ({ id: "fb_1", email: "a@example.com" }) })

    await provider.validateCallback({ query: { code: "abc", state } } as never, service)

    expect(identities.create).toHaveBeenCalledWith(expect.objectContaining({ entity_id: "a@example.com" }))
    expect(JSON.stringify(identities.create.mock.calls)).not.toContain("facebook-token")
  })

  it("refuses a profile without an email, even when an identity exists for its Facebook id", async () => {
    const { provider, identities, service } = setup()
    const started = await provider.authenticate({ body: { callback_url: "https://shop.example.com/register/social" } } as never, service)
    const state = new URL(started.location!).searchParams.get("state")!
    fetchMock
      .mockResolvedValueOnce({ ok: true, json: async () => ({ access_token: "token" }) })
      .mockResolvedValueOnce({ json: async () => ({ id: "fb_1", name: "Ada" }) })

    const result = await provider.validateCallback({ query: { code: "abc", state } } as never, service)

    expect(result).toEqual({ success: false, error: "Facebook did not share an email address" })
    expect(identities.retrieve).not.toHaveBeenCalled()
    expect(identities.create).not.toHaveBeenCalled()
  })
})
