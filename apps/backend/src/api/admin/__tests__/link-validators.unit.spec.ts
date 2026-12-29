import { PostAdminCreateAnnouncementMessageSchema } from "../announcement-bar/messages/route"
import { PostAdminUpdateAnnouncementMessageSchema } from "../announcement-bar/messages/[id]/route"
import { linkField } from "../link-validators"

describe("linkField", () => {
  it.each(["/special-offers", "/", "https://example.com/sale", "HTTP://example.com"])("accepts %s", (link) => {
    expect(linkField.safeParse(link).success).toBe(true)
  })

  it.each(["javascript:alert(1)", "data:text/html,x", "//evil.example", "/\\evil.example", "special-offers", "https://", "https:// a b", " "])("refuses %s", (link) => {
    expect(linkField.safeParse(link).success).toBe(false)
  })
})

describe("announcement message links", () => {
  it.each([
    ["creating", PostAdminCreateAnnouncementMessageSchema],
    ["updating", PostAdminUpdateAnnouncementMessageSchema],
  ])("allows shop paths and no link, but not scripts, when %s", (_, schema) => {
    const accepts = (link_url: string | null) => schema.safeParse({ message: "Sale", link_url }).success

    expect([accepts("/special-offers"), accepts(null), accepts("javascript:alert(1)")]).toEqual([true, true, false])
  })
})
