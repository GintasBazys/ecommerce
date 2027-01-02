/// <reference types="jest" />
import { HomeBannerRecord, sanitizeHomeSeoHtml, selectHomeContent } from "../home-content"
import { isWithinSchedule } from "../schedule"

const now = new Date("2026-12-05T12:00:00Z")

function banner(overrides: Partial<HomeBannerRecord>): HomeBannerRecord {
  return {
    id: "hb_1", placement: "hero", title: "Title", subtitle: null, alt_text: "Alt", link_url: "/special-offers",
    image_url: "https://cdn.test/a.webp", mobile_image_url: null, is_active: true, starts_at: null, ends_at: null, sort_order: 0,
    ...overrides,
  }
}

describe("isWithinSchedule", () => {
  it("accepts open windows and rejects future starts or past ends", () => {
    expect(isWithinSchedule(now, null, null)).toBe(true)
    expect(isWithinSchedule(now, "2026-12-06T00:00:00Z", null)).toBe(false)
    expect(isWithinSchedule(now, null, new Date("2026-12-04T00:00:00Z"))).toBe(false)
    expect(isWithinSchedule(now, "2026-12-01T00:00:00Z", "2026-12-31T00:00:00Z")).toBe(true)
  })
})

describe("selectHomeContent", () => {
  it("returns live banners per placement in sort order without admin-only fields", () => {
    const result = selectHomeContent(
      [
        banner({ id: "b", sort_order: 2 }),
        banner({ id: "a", sort_order: 1 }),
        banner({ id: "side", placement: "hero_side" }),
        banner({ id: "off", is_active: false }),
        banner({ id: "expired", ends_at: "2026-12-01T00:00:00Z" }),
      ],
      null,
      now
    )

    expect(result.hero.map((item) => item.id)).toEqual(["a", "b"])
    expect(result.hero_side.map((item) => item.id)).toEqual(["side"])
    expect(result.promo).toEqual([])
    expect(result.hero[0]).not.toHaveProperty("is_active")
    expect(result.seo).toBeNull()
  })

  it("shows the SEO block only while it is active", () => {
    const seo = { heading: "Shop", content_html: "<p>shop</p>", is_active: true }

    expect(selectHomeContent([], seo, now).seo).toEqual({ heading: "Shop", content_html: "<p>shop</p>" })
    expect(selectHomeContent([], { ...seo, is_active: false }, now).seo).toBeNull()
  })

  it("cleans the SEO text, since a translated one was never cleaned", () => {
    const seo = { heading: "Shop", content_html: "<p>shop</p><script>alert(1)</script>", is_active: true }

    expect(selectHomeContent([], seo, now).seo?.content_html).toBe("<p>shop</p>")
  })
})

describe("selectHomeContent links", () => {
  // Translations are saved without the check that the banner's own link gets.
  it("leaves out a banner whose link is not one the shop may show", () => {
    const banners = [banner({ id: "ok" }), banner({ id: "bad", link_url: "//evil.example" })]

    expect(selectHomeContent(banners, null, now).hero.map(({ id }) => id)).toEqual(["ok"])
  })
})

describe("sanitizeHomeSeoHtml", () => {
  it("keeps text markup and strips scripts, images, attributes and unsafe links", () => {
    const html = sanitizeHomeSeoHtml(
      '<h2 class="x">Delivery</h2><p onclick="x()">Fast <strong>shipping</strong></p><script>alert(1)</script><img src="x"><a href="javascript:alert(1)">bad</a><a href="/shipping">ok</a>'
    )

    expect(html).toBe('<h2>Delivery</h2><p>Fast <strong>shipping</strong></p><a>bad</a><a href="/shipping">ok</a>')
  })
})
