/// <reference types="jest" />
import { PostAdminCreateHomeBannerSchema, PostAdminUpdateHomeBannerSchema } from "../validators"

const banner = {
  placement: "hero",
  title: "Winter sale",
  alt_text: "Winter jackets",
  link_url: "/special-offers",
  image_url: "https://cdn.test/a.webp",
  image_file_id: "file_1",
}

describe("home banner validators", () => {
  it("rejects a schedule that ends before it starts", () => {
    const window = { starts_at: "2026-12-10T10:00:00.000Z", ends_at: "2026-12-01T10:00:00.000Z" }

    expect(PostAdminCreateHomeBannerSchema.safeParse({ ...banner, ...window }).success).toBe(false)
    expect(PostAdminUpdateHomeBannerSchema.safeParse(window).success).toBe(false)
  })

  it("accepts open-ended, cleared and ordered schedules", () => {
    expect(PostAdminCreateHomeBannerSchema.safeParse({ ...banner, starts_at: "2026-12-01T10:00:00.000Z", ends_at: null }).success).toBe(true)
    expect(PostAdminUpdateHomeBannerSchema.safeParse({ starts_at: null, ends_at: "" }).success).toBe(true)
    expect(
      PostAdminUpdateHomeBannerSchema.safeParse({ starts_at: "2026-12-01T10:00:00.000Z", ends_at: "2026-12-10T10:00:00.000Z" }).success
    ).toBe(true)
  })
})
