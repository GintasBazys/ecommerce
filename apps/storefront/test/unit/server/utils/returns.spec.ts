import { beforeEach, describe, expect, it, vi } from "vitest"


import { getReturnableItems, type ReturnOrder, validateReturnRequest } from "../../../../server/utils/returns"
import { createH3Error } from "../../../utils/server-route"

import type { ReturnableItem } from "~~/shared/returns"

// Globals are unstubbed after each test.
beforeEach(() => {
    vi.stubGlobal("createError", createH3Error)
})

const DELIVERED_AT = "2026-12-01T10:00:00.000Z"
const DAY_MS = 24 * 60 * 60 * 1000

function order(overrides: Partial<ReturnOrder> = {}): ReturnOrder {
    return {
        id: "order_01",
        email: "ada@example.com",
        customer_id: "cus_01",
        status: "completed",
        items: [
            {
                id: "item_01",
                product_title: "Desk lamp",
                title: "Black",
                variant_title: "Black",
                thumbnail: null,
                detail: { delivered_quantity: 3, return_requested_quantity: 1, return_received_quantity: { numeric: 1 }, written_off_quantity: "0" }
            },
            { id: "item_02", title: "Mug", detail: { delivered_quantity: 0 } }
        ],
        fulfillments: [{ delivered_at: DELIVERED_AT, items: [{ line_item_id: "item_01" }] }],
        ...overrides
    }
}

const afterDelivery = (days: number) => new Date(new Date(DELIVERED_AT).getTime() + days * DAY_MS)

describe("getReturnableItems", () => {
    it("allows what was delivered and not already requested or received, inside the window", () => {
        const [lamp, mug] = getReturnableItems(order(), afterDelivery(5))

        expect(lamp).toEqual({
            id: "item_01",
            title: "Desk lamp",
            variant_title: "Black",
            thumbnail: null,
            returnable_quantity: 1,
            requested_quantity: 1,
            window_ends_at: afterDelivery(30).toISOString(),
            final_sale: false
        })
        expect(mug).toMatchObject({ id: "item_02", title: "Mug", returnable_quantity: 0, window_ends_at: null })
    })

    it("closes the window 30 days after delivery", () => {
        expect(getReturnableItems(order(), afterDelivery(30))[0]?.returnable_quantity).toBe(1)
        expect(getReturnableItems(order(), new Date(afterDelivery(30).getTime() + 1))[0]?.returnable_quantity).toBe(0)
    })

    it("uses the latest delivery that contains the item", () => {
        const fulfillments = [
            { delivered_at: DELIVERED_AT, items: [{ line_item_id: "item_01" }] },
            { delivered_at: afterDelivery(10).toISOString(), items: [{ line_item_id: "item_01" }] },
            { delivered_at: afterDelivery(20).toISOString(), items: [{ line_item_id: "item_other" }] }
        ]

        expect(getReturnableItems(order({ fulfillments }), afterDelivery(35))[0]?.window_ends_at).toBe(afterDelivery(40).toISOString())
    })

    it("counts a shipped item as delivered a week after shipping when nobody marked the delivery", () => {
        const shipped = order({
            items: [{ id: "item_01", title: "Lamp", detail: { shipped_quantity: 2, delivered_quantity: 0 } }],
            fulfillments: [{ delivered_at: null, shipped_at: DELIVERED_AT, items: [{ line_item_id: "item_01" }] }]
        })

        expect(getReturnableItems(shipped, afterDelivery(1))[0]).toMatchObject({
            returnable_quantity: 2,
            window_ends_at: afterDelivery(37).toISOString()
        })
    })

    it("never lets final-sale items be returned", () => {
        const finalSale = order({
            items: [{ id: "item_01", title: "Gift card", variant: { product: { metadata: { final_sale: "true" } } }, detail: { delivered_quantity: 1 } }]
        })

        expect(getReturnableItems(finalSale, afterDelivery(1))[0]).toMatchObject({ returnable_quantity: 0, final_sale: true })
    })

    it("ignores undelivered fulfillments and returns nothing for a canceled order", () => {
        expect(getReturnableItems(order({ fulfillments: [{ delivered_at: null, items: [{ line_item_id: "item_01" }] }] }), afterDelivery(1))[0])
            .toMatchObject({ returnable_quantity: 0, window_ends_at: null })
        expect(getReturnableItems(order({ status: "canceled" }), afterDelivery(1))).toEqual([])
    })
})

describe("validateReturnRequest", () => {
    const returnable: ReturnableItem[] = [
        { id: "item_01", title: "Desk lamp", variant_title: null, thumbnail: null, returnable_quantity: 2, requested_quantity: 0, window_ends_at: DELIVERED_AT, final_sale: false },
        { id: "item_02", title: "Mug", variant_title: null, thumbnail: null, returnable_quantity: 0, requested_quantity: 0, window_ends_at: null, final_sale: false }
    ]
    const reasons = [{ id: "rr_size", label: "Wrong size" }]

    it("keeps only the known fields and trims the note", () => {
        const body = {
            receive_now: true,
            location_id: "sloc_1",
            items: [{ id: "item_01", quantity: 2, reason_id: "rr_size", note: "  Too big  ", extra: "x" }]
        }

        expect(validateReturnRequest(body, returnable, reasons)).toEqual([{ id: "item_01", quantity: 2, reason_id: "rr_size", note: "Too big" }])
        expect(validateReturnRequest({ items: [{ id: "item_01", quantity: 1, reason_id: "rr_size", note: " " }] }, returnable, reasons)).toEqual([
            { id: "item_01", quantity: 1, reason_id: "rr_size" }
        ])
    })

    it.each([
        ["no items", { items: [] }, "api.returns.chooseItem", undefined],
        ["a body that isn't an object", null, "api.returns.chooseItem", undefined],
        ["an item that can't be returned", { items: [{ id: "item_02", quantity: 1, reason_id: "rr_size" }] }, "api.returns.notReturnable", undefined],
        ["an unknown item", { items: [{ id: "item_99", quantity: 1, reason_id: "rr_size" }] }, "api.returns.notReturnable", undefined],
        [
            "the same item twice",
            { items: [{ id: "item_01", quantity: 1, reason_id: "rr_size" }, { id: "item_01", quantity: 1, reason_id: "rr_size" }] },
            "api.returns.notReturnable",
            undefined
        ],
        ["too many", { items: [{ id: "item_01", quantity: 3, reason_id: "rr_size" }] }, "api.returns.tooMany", { max: 2 }],
        ["a fraction", { items: [{ id: "item_01", quantity: 1.5, reason_id: "rr_size" }] }, "api.returns.tooMany", { max: 2 }],
        ["an unknown reason", { items: [{ id: "item_01", quantity: 1, reason_id: "rr_other" }] }, "api.returns.chooseReason", {}],
        ["a long note", { items: [{ id: "item_01", quantity: 1, reason_id: "rr_size", note: "x".repeat(501) }] }, "api.returns.noteTooLong", { max: 500 }]
    ])("rejects %s", (_, body, key, params) => {
        expect(() => validateReturnRequest(body, returnable, reasons)).toThrow(
            expect.objectContaining({
                statusCode: 400,
                statusMessage: key,
                data: expect.objectContaining({ customerMessage: key, ...(params && { params: expect.objectContaining(params) }) })
            })
        )
    })
})
