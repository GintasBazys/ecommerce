import { identityHasEmail } from "../identity-email"

describe("identityHasEmail", () => {
  it.each([
    ["an email/password login", { entity_id: "ada@example.com" }],
    ["an email the provider shared", { entity_id: "10987", user_metadata: { email: "Ada@Example.com" } }],
  ])("accepts %s with the same email", (_, identity) => {
    expect(identityHasEmail([identity], "ada@example.com")).toBe(true)
  })

  it.each([
    ["a login without an email", [{ entity_id: "10987", user_metadata: { email: undefined } }]],
    ["a login with another email", [{ entity_id: "eve@example.com", user_metadata: { email: "eve@example.com" } }]],
    ["no provider identities", undefined],
  ])("refuses %s", (_, identities) => {
    expect(identityHasEmail(identities, "ada@example.com")).toBe(false)
  })

  it("never matches an empty email", () => {
    expect(identityHasEmail([{ entity_id: "" }], "")).toBe(false)
  })
})
