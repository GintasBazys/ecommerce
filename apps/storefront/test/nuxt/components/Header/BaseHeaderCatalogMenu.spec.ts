import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { NavigationCategory } from "~/types/navigation"

import BaseHeaderCatalogMenu from "~/components/Header/BaseHeaderCatalogMenu.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

function category(id: string, parentId: string | null = null): NavigationCategory {
    return { id, handle: id, name: id, parentId }
}

const shop = [category("shirts"), category("pants"), category("merch"), category("shorts", "pants"), category("t-shirts", "shirts")]

async function mountMenu(categories: NavigationCategory[] = shop, open = true) {
    return trackWrapper(await mountSuspended(BaseHeaderCatalogMenu, { props: { open, categories }, attachTo: document.body }))
}

type Menu = Awaited<ReturnType<typeof mountMenu>>

const topLink = (wrapper: Menu, id: string) => wrapper.get(`nav a[href="/category/${id}"]`)

// The category whose pane is visible; every other pane must be hidden.
function visiblePane(wrapper: Menu): string | undefined {
    const panes = wrapper.findAll("nav > ul > li > div").filter((pane) => !pane.classes("invisible"))
    expect(panes).toHaveLength(1)
    return panes[0]?.findAll("a").at(-1)?.attributes("href")?.replace("/category/", "")
}

function movePointer(wrapper: Menu, id: string, options: PointerEventInit = {}) {
    return topLink(wrapper, id).trigger("pointermove", { pointerType: "mouse", movementX: 0, movementY: 5, ...options })
}

describe("BaseHeaderCatalogMenu", () => {
    afterEach(() => {
        vi.useRealTimers()
        cleanupMountedWrappers()
    })

    it("opens from its button and says whether it is open", async () => {
        const wrapper = await mountMenu(shop, false)
        const toggle = wrapper.get("button")

        expect(toggle.attributes("aria-expanded")).toBe("false")
        expect(wrapper.find("nav").exists()).toBe(false)

        await toggle.trigger("click")
        expect(wrapper.emitted("update:open")).toEqual([[true]])

        await wrapper.setProps({ open: true })
        expect(toggle.attributes("aria-expanded")).toBe("true")
        expect(wrapper.get("nav").attributes("id")).toBe(toggle.attributes("aria-controls"))
    })

    it("links every category followed by its subcategories, in tab order", async () => {
        const wrapper = await mountMenu()

        expect(wrapper.findAll("nav a").map((link) => link.attributes("href"))).toEqual([
            "/category/shirts",
            "/category/t-shirts",
            "/category/shirts",
            "/category/pants",
            "/category/shorts",
            "/category/pants",
            "/category/merch",
            "/category/merch",
            "/category/all-products"
        ])
    })

    it("opens on the first category and switches when the pointer rests on another", async () => {
        const wrapper = await mountMenu()
        vi.useFakeTimers()
        expect(visiblePane(wrapper)).toBe("shirts")

        await movePointer(wrapper, "pants")
        expect(visiblePane(wrapper)).toBe("shirts")

        await vi.advanceTimersByTimeAsync(100)
        expect(visiblePane(wrapper)).toBe("pants")
    })

    it("does not switch while the pointer crosses categories or heads for the open pane", async () => {
        const wrapper = await mountMenu()
        vi.useFakeTimers()

        for (const id of ["pants", "merch", "pants", "merch"]) {
            await movePointer(wrapper, id)
            await vi.advanceTimersByTimeAsync(50)
            expect(visiblePane(wrapper)).toBe("shirts")
        }

        for (let step = 0; step < 5; step++) {
            await movePointer(wrapper, "pants", { movementX: 8 })
            await vi.advanceTimersByTimeAsync(50)
        }
        await topLink(wrapper, "pants").trigger("pointerleave")
        await vi.advanceTimersByTimeAsync(500)
        expect(visiblePane(wrapper)).toBe("shirts")
    })

    it("shows the pane of the category that gets keyboard focus", async () => {
        const wrapper = await mountMenu()

        wrapper.get<HTMLAnchorElement>('nav a[href="/category/pants"]').element.focus()
        await nextTick()

        expect(visiblePane(wrapper)).toBe("pants")
    })

    it("shows the subcategories on the first tap and follows the link on the second", async () => {
        const wrapper = await mountMenu()
        const tap = async () => {
            await topLink(wrapper, "pants").trigger("pointerdown", { pointerType: "touch" })
            const click = new MouseEvent("click", { bubbles: true, cancelable: true })
            topLink(wrapper, "pants").element.dispatchEvent(click)
            await nextTick()
        }

        await tap()
        expect(visiblePane(wrapper)).toBe("pants")
        expect(wrapper.emitted("update:open")).toBeUndefined()

        await tap()
        expect(wrapper.emitted("update:open")).toEqual([[false]])
    })

    it("limits a long list of subcategories and still links to the whole category", async () => {
        const children = Array.from({ length: 13 }, (_, index) => category(`child-${index}`, "long"))
        const wrapper = await mountMenu([category("long"), ...children])

        expect(wrapper.findAll('ul[aria-label="long"] a')).toHaveLength(12)
        expect(wrapper.findAll('nav a[href="/category/long"]').at(-1)?.text()).toContain("View all in long")
    })

    it("closes with Escape and gives focus back to its button", async () => {
        const wrapper = await mountMenu()
        const link = wrapper.get<HTMLAnchorElement>("nav a")
        link.element.focus()

        await link.trigger("keydown", { key: "Escape" })

        expect(wrapper.emitted("update:open")).toEqual([[false]])
        expect(document.activeElement).toBe(wrapper.get("button").element)
    })

    it("closes when focus or a press lands outside it, not inside", async () => {
        const wrapper = await mountMenu()
        const link = wrapper.get("nav a")

        await link.trigger("focusout", { relatedTarget: wrapper.get("button").element })
        await link.trigger("pointerdown")
        expect(wrapper.emitted("update:open")).toBeUndefined()

        await link.trigger("focusout", { relatedTarget: document.body })
        document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }))
        expect(wrapper.emitted("update:open")).toEqual([[false], [false]])
    })
})
