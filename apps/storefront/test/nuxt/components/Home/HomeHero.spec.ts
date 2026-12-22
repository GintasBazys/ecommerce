import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { VueWrapper } from "@vue/test-utils"
import type { HomeBanner } from "~~/shared/home-content"

import HomeHero from "~/components/Home/HomeHero.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

function banner(id: string, title: string): HomeBanner {
    return {
        id,
        title,
        subtitle: null,
        alt_text: title,
        link_url: "/special-offers",
        image_url: `/images/home/${id}.svg`,
        mobile_image_url: null
    }
}

const slides = [banner("one", "First"), banner("two", "Second"), banner("three", "Third")]

function activeSlideLabel(wrapper: VueWrapper): string | undefined {
    return wrapper.find('[aria-roledescription="slide"]:not([aria-hidden])').attributes("aria-label")
}

async function drag(wrapper: VueWrapper, from: [number, number], to: [number, number]): Promise<void> {
    const viewport = wrapper.get(".ui-swipe-viewport")
    const init = { pointerId: 1, pointerType: "touch", button: 0 }

    await viewport.trigger("pointerdown", { ...init, clientX: from[0], clientY: from[1] })
    await viewport.trigger("pointermove", { ...init, clientX: (from[0] + to[0]) / 2, clientY: (from[1] + to[1]) / 2 })
    await viewport.trigger("pointermove", { ...init, clientX: to[0], clientY: to[1] })
    await viewport.trigger("pointerup", { ...init, clientX: to[0], clientY: to[1] })
}

describe("HomeHero", () => {
    afterEach(() => cleanupMountedWrappers())

    it("moves to the next and previous slide on a horizontal swipe, wrapping around", async () => {
        const wrapper = trackWrapper(await mountSuspended(HomeHero, { props: { slides, sideBanners: [] } }))

        expect(activeSlideLabel(wrapper)).toBe("1 of 3")

        await drag(wrapper, [300, 100], [150, 105])
        expect(activeSlideLabel(wrapper)).toBe("2 of 3")

        await drag(wrapper, [150, 100], [300, 100])
        await drag(wrapper, [150, 100], [300, 100])
        expect(activeSlideLabel(wrapper)).toBe("3 of 3")
    })

    it("wraps from the first slide to the last by one step through a copy, then settles on the real slide", async () => {
        const wrapper = trackWrapper(await mountSuspended(HomeHero, { props: { slides, sideBanners: [] } }))
        const track = () => wrapper.get(`#${wrapper.get("[aria-controls]").attributes("aria-controls")}`)

        expect(track().attributes("style")).toContain("translateX(calc(-100% + 0px))")

        await drag(wrapper, [150, 100], [300, 100])

        // One step back onto the copy of the last slide, not a sweep across every slide.
        expect(track().attributes("style")).toContain("translateX(calc(0% + 0px))")
        expect(activeSlideLabel(wrapper)).toBe("3 of 3")

        await vi.waitFor(() => expect(track().attributes("style")).toContain("translateX(calc(-300% + 0px))"))
        expect(wrapper.findAll('[aria-roledescription="slide"]')).toHaveLength(3)
    })

    it("ignores short and mostly vertical movements", async () => {
        const wrapper = trackWrapper(await mountSuspended(HomeHero, { props: { slides, sideBanners: [] } }))

        await drag(wrapper, [300, 100], [280, 100])
        await drag(wrapper, [300, 100], [200, 300])

        expect(activeSlideLabel(wrapper)).toBe("1 of 3")
    })

    it("moves on a quick flick that is shorter than the drag distance", async () => {
        const wrapper = trackWrapper(await mountSuspended(HomeHero, { props: { slides, sideBanners: [] } }))
        const viewport = wrapper.get(".ui-swipe-viewport")
        const init = { pointerId: 1, pointerType: "mouse", button: 0, buttons: 1, clientY: 100 }
        let clock = 1000
        vi.spyOn(performance, "now").mockImplementation(() => clock)

        await viewport.trigger("pointerdown", { ...init, clientX: 300 })
        clock += 20
        await viewport.trigger("pointermove", { ...init, clientX: 280 })
        clock += 20
        await viewport.trigger("pointermove", { ...init, clientX: 260 })
        await viewport.trigger("pointerup", { ...init, clientX: 260 })
        vi.restoreAllMocks()

        expect(activeSlideLabel(wrapper)).toBe("2 of 3")
    })

    it("does not follow the banner link when a swipe ends", async () => {
        const wrapper = trackWrapper(await mountSuspended(HomeHero, { props: { slides, sideBanners: [] } }))

        await drag(wrapper, [300, 100], [150, 100])

        const click = new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 })
        wrapper.get("a").element.dispatchEvent(click)

        expect(click.defaultPrevented).toBe(true)
    })
})
