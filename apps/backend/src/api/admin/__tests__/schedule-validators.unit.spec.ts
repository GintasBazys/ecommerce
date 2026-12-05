/// <reference types="jest" />
import { PostAdminCreateAnnouncementMessageSchema } from "../announcement-bar/messages/route"
import { PostAdminUpdateAnnouncementMessageSchema } from "../announcement-bar/messages/[id]/route"

describe("announcement message schedule validation", () => {
  it("rejects a schedule that ends before it starts", () => {
    const window = { starts_at: "2026-12-10T10:00:00.000Z", ends_at: "2026-12-01T10:00:00.000Z" }

    expect(PostAdminCreateAnnouncementMessageSchema.safeParse({ message: "Free shipping", ...window }).success).toBe(false)
    expect(PostAdminUpdateAnnouncementMessageSchema.safeParse(window).success).toBe(false)
  })

  it("accepts open-ended, cleared and ordered schedules", () => {
    expect(
      PostAdminCreateAnnouncementMessageSchema.safeParse({ message: "Free shipping", starts_at: "2026-12-01T10:00:00.000Z", ends_at: null }).success
    ).toBe(true)
    expect(PostAdminUpdateAnnouncementMessageSchema.safeParse({ starts_at: null, ends_at: "" }).success).toBe(true)
    expect(
      PostAdminUpdateAnnouncementMessageSchema.safeParse({ starts_at: "2026-12-01T10:00:00.000Z", ends_at: "2026-12-10T10:00:00.000Z" }).success
    ).toBe(true)
  })
})
