/// <reference types="jest" />
import { HomeBannerRecord, sanitizeHomeSeoHtml, selectHomeContent } from "../home-content"
import { normalizeContentLocale } from "../locale"
import { isWithinSchedule } from "../schedule"

const now = new Date("2026-12-05T12:00:00Z")

function banner(overrides: Partial<HomeBannerRecord>): HomeBannerRecord {
  return {
    id: "hb_1", placement: "hero", locale: null, title: "Title", subtitle: null, alt_text: "Alt", link_url: "/special-offers",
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

describe("normalizeContentLocale", () => {
  it("maps Medusa locales to app locales and falls back to en", () => {
    expect(normalizeContentLocale("lt-LT")).toBe("lt")
    expect(normalizeContentLocale("LT")).toBe("lt")
    expect(normalizeContentLocale("de")).toBe("en")
    expect(normalizeContentLocale(undefined)).toBe("en")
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
      [],
      "en",
      now
    )

    expect(result.hero.map((item) => item.id)).toEqual(["a", "b"])
    expect(result.hero_side.map((item) => item.id)).toEqual(["side"])
    expect(result.promo).toEqual([])
    expect(result.hero[0]).not.toHaveProperty("is_active")
    expect(result.seo).toBeNull()
  })

  it("uses locale-specific banners and shared ones, falling back to the default locale when a locale has none", () => {
    const banners = [banner({ id: "shared" }), banner({ id: "en", locale: "en" }), banner({ id: "lt", locale: "lt", placement: "promo" })]

    expect(selectHomeContent(banners, [], "en", now).hero.map((item) => item.id)).toEqual(["shared", "en"])
    // Lithuanian has no hero of its own, so it gets the default-locale hero.
    expect(selectHomeContent(banners, [], "lt", now).hero.map((item) => item.id)).toEqual(["shared", "en"])
    expect(selectHomeContent(banners, [], "lt", now).promo.map((item) => item.id)).toEqual(["lt"])
    expect(selectHomeContent(banners, [], "en", now).promo).toEqual([])
  })

  it("picks the SEO block for the locale, then the default locale", () => {
    const seo = [
      { locale: "en", heading: "Shop", content_html: "<p>en</p>", is_active: true },
      { locale: "lt", heading: "Parduotuvė", content_html: "<p>lt</p>", is_active: false },
    ]

    expect(selectHomeContent([], seo, "lt", now).seo).toEqual({ heading: "Shop", content_html: "<p>en</p>" })
    expect(selectHomeContent([], [{ ...seo[1], is_active: true }], "lt", now).seo?.heading).toBe("Parduotuvė")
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
