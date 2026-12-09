import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, readBody } from "h3"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { OrderReturnsResponse } from "~~/shared/returns"

import ReturnRequestModal from "~/components/Orders/ReturnRequestModal.vue"
import { cleanupDocumentBody, cleanupMountedWrappers, getBodyElement, trackWrapper } from "~~/test/utils/dom"

const listEndpoint = vi.fn()
const requestEndpoint = vi.fn()
registerEndpoint("/api/orders/order_01/returns", { method: "GET", handler: () => listEndpoint() })
registerEndpoint("/api/orders/order_01/returns", { method: "POST", handler: requestEndpoint })

const inWindow = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString()

const RETURNS: OrderReturnsResponse = {
    items: [
        { id: "item_01", title: "Desk lamp", variant_title: "Black", thumbnail: null, returnable_quantity: 2, requested_quantity: 0, window_ends_at: inWindow, final_sale: false },
        { id: "item_02", title: "Mug", variant_title: null, thumbnail: null, returnable_quantity: 0, requested_quantity: 0, window_ends_at: null, final_sale: false },
        { id: "item_03", title: "Gift card", variant_title: null, thumbnail: null, returnable_quantity: 0, requested_quantity: 0, window_ends_at: inWindow, final_sale: true }
    ],
    reasons: [{ id: "rr_size", label: "Wrong size" }],
    returns: []
}

async function mountModal() {
    const wrapper = trackWrapper(await mountSuspended(ReturnRequestModal, { props: { modelValue: true, orderId: "order_01" } }))
    await vi.waitFor(() => expect(document.body.querySelector("form")).not.toBeNull())
    return wrapper
}

function bodyText(): string {
    return document.body.textContent ?? ""
}

async function submit(): Promise<void> {
    getBodyElement<HTMLFormElement>("form", "Return form").dispatchEvent(new Event("submit", { cancelable: true }))
    await new Promise((resolve) => setTimeout(resolve))
}

describe("ReturnRequestModal", () => {
    afterEach(() => {
        cleanupMountedWrappers()
        cleanupDocumentBody()
        listEndpoint.mockReset()
        requestEndpoint.mockReset()
    })

    it("lists returnable items and explains the ones that can't be returned", async () => {
        listEndpoint.mockReturnValue(RETURNS)
        await mountModal()

        expect(bodyText()).toContain("Request a return")
        expect(bodyText()).toContain("Desk lamp")
        expect(bodyText()).toContain("Up to 2")
        expect(bodyText()).toContain("Mug")
        expect(bodyText()).toContain("Not shipped yet")
        expect(bodyText()).toContain("Final sale, can't be returned")
        expect(document.body.querySelectorAll('input[type="checkbox"]')).toHaveLength(1)
    })

    it("asks for an item, then a reason, before sending", async () => {
        listEndpoint.mockReturnValue(RETURNS)
        await mountModal()

        await submit()
        await vi.waitFor(() => expect(bodyText()).toContain("Choose at least one item"))

        getBodyElement<HTMLInputElement>('input[type="checkbox"]', "Item checkbox").click()
        await vi.waitFor(() => expect(document.body.querySelectorAll("select")).toHaveLength(2))
        await submit()

        await vi.waitFor(() => expect(bodyText()).toContain("Choose a reason."))
        expect(document.body.querySelectorAll("select")[1]?.getAttribute("aria-invalid")).toBe("true")
        expect(requestEndpoint).not.toHaveBeenCalled()
    })

    it("sends the chosen items and closes", async () => {
        listEndpoint.mockReturnValue(RETURNS)
        let body: unknown
        requestEndpoint.mockImplementation(async (event) => {
            body = await readBody(event)
            return { return: { id: "ret_01", display_id: 1, status: "requested" } }
        })
        const wrapper = await mountModal()

        getBodyElement<HTMLInputElement>('input[type="checkbox"]', "Item checkbox").click()
        await vi.waitFor(() => expect(document.body.querySelectorAll("select")).toHaveLength(2))
        const [quantity, reason] = [...document.body.querySelectorAll("select")]
        quantity!.value = "2"
        quantity!.dispatchEvent(new Event("change"))
        reason!.value = "rr_size"
        reason!.dispatchEvent(new Event("change"))
        const note = getBodyElement<HTMLTextAreaElement>("textarea", "Note")
        note.value = "  Too big  "
        note.dispatchEvent(new Event("input"))
        await submit()

        await vi.waitFor(() => expect(wrapper.emitted("requested")).toHaveLength(1))
        expect(body).toEqual({ items: [{ id: "item_01", quantity: 2, reason_id: "rr_size", note: "Too big" }] })
        expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([false])
    })

    it("shows the server's message when the request fails", async () => {
        listEndpoint.mockReturnValue(RETURNS)
        requestEndpoint.mockImplementation(() => {
            throw createError({ statusCode: 503, statusMessage: "Returns are unavailable right now. Please contact us." })
        })
        await mountModal()

        getBodyElement<HTMLInputElement>('input[type="checkbox"]', "Item checkbox").click()
        await vi.waitFor(() => expect(document.body.querySelectorAll("select")).toHaveLength(2))
        const reason = document.body.querySelectorAll("select")[1]!
        reason.value = "rr_size"
        reason.dispatchEvent(new Event("change"))
        await submit()

        await vi.waitFor(() => expect(document.body.querySelector('[role="alert"]')?.textContent).toContain("Returns are unavailable"))
    })
})
