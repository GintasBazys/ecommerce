import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { effectScope, ref } from "vue"

import { resistPastEdges, useHorizontalSwipe } from "~/composables/shared/useHorizontalSwipe"

function pointer(clientX: number, timeStamp: number, clientY = 100, pointerType = "touch", buttons = 1) {
    return { pointerId: 1, pointerType, button: 0, buttons, clientX, clientY, timeStamp } as PointerEvent
}

// Whether a click right now would be kept from the link under it. `detail` is 0 for a click from the keyboard.
function clickIsCancelled(swipe: ReturnType<typeof useHorizontalSwipe>, detail = 1): boolean {
    const click = { detail, preventDefault: vi.fn(), stopPropagation: vi.fn() }
    swipe.swipeHandlers.onClickCapture(click as unknown as MouseEvent)
    return click.preventDefault.mock.calls.length > 0
}

describe("resistPastEdges", () => {
    it("follows the pointer up to an edge and damps the pull past it", () => {
        expect(resistPastEdges(-60, 100, 200)).toBe(-60)
        expect(resistPastEdges(200, 100, 200)).toBe(135)
        expect(resistPastEdges(-300, 100, 200)).toBe(-235)
        expect(resistPastEdges(100, 0, Infinity)).toBe(35)
        expect(resistPastEdges(-100, 0, Infinity)).toBe(-100)
    })
})

describe("useHorizontalSwipe", () => {
    let frames: FrameRequestCallback[]

    beforeEach(() => {
        frames = []
        vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback))
        vi.stubGlobal("cancelAnimationFrame", vi.fn())
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    function setup(enabled = true) {
        const onRelease = vi.fn<(offset: number, velocity: number) => void>()
        const scope = effectScope()
        const swipe = scope.run(() => useHorizontalSwipe(ref(null), { enabled: () => enabled, onRelease }))!
        return { swipe, onRelease, scope }
    }

    it("starts moving from where the swipe is recognised, without jumping by the recognition distance", () => {
        const { swipe } = setup()

        swipe.swipeHandlers.onPointerdown(pointer(300, 0))
        swipe.swipeHandlers.onPointermove(pointer(290, 16))
        frames.shift()?.(0)

        expect(swipe.dragging.value).toBe(true)
        expect(swipe.dragOffset.value).toBe(-2)
    })

    it("renders the latest position once per frame", () => {
        const { swipe } = setup()

        swipe.swipeHandlers.onPointerdown(pointer(300, 0))
        swipe.swipeHandlers.onPointermove(pointer(280, 8))
        swipe.swipeHandlers.onPointermove(pointer(260, 12))

        expect(frames).toHaveLength(1)
        frames.shift()?.(0)
        expect(swipe.dragOffset.value).toBe(-32)
    })

    it("releases with the pointer's recent speed", () => {
        const { swipe, onRelease } = setup()

        swipe.swipeHandlers.onPointerdown(pointer(300, 0))
        swipe.swipeHandlers.onPointermove(pointer(250, 20))
        swipe.swipeHandlers.onPointermove(pointer(200, 40))
        swipe.swipeHandlers.onPointerup(pointer(150, 60))

        expect(onRelease).toHaveBeenCalledWith(-142, -2.5)
        expect(swipe.dragOffset.value).toBe(0)
    })

    it("releases with no speed when the finger stopped before lifting", () => {
        const { swipe, onRelease } = setup()

        swipe.swipeHandlers.onPointerdown(pointer(300, 0))
        swipe.swipeHandlers.onPointermove(pointer(200, 20))
        swipe.swipeHandlers.onPointerup(pointer(200, 400))

        expect(onRelease).toHaveBeenCalledWith(-92, 0)
    })

    it("ignores a movement that starts mostly vertical", () => {
        const { swipe, onRelease } = setup()

        swipe.swipeHandlers.onPointerdown(pointer(300, 0))
        swipe.swipeHandlers.onPointermove(pointer(295, 16, 140))
        swipe.swipeHandlers.onPointerup(pointer(200, 40, 140))

        expect(swipe.dragging.value).toBe(false)
        expect(onRelease).not.toHaveBeenCalled()
    })

    it("drags with a mouse that starts out moving more down than sideways", () => {
        const { swipe, onRelease } = setup()

        swipe.swipeHandlers.onPointerdown(pointer(300, 0, 100, "mouse"))
        swipe.swipeHandlers.onPointermove(pointer(296, 16, 112, "mouse"))
        swipe.swipeHandlers.onPointermove(pointer(250, 32, 118, "mouse"))
        swipe.swipeHandlers.onPointerup(pointer(200, 400, 120, "mouse"))

        expect(onRelease).toHaveBeenCalledWith(-92, 0)
    })

    it("does not drag with a mouse that was released outside the element", () => {
        const { swipe, onRelease } = setup()

        swipe.swipeHandlers.onPointerdown(pointer(300, 0, 100, "mouse"))
        swipe.swipeHandlers.onPointermove(pointer(302, 16, 140, "mouse"))
        swipe.swipeHandlers.onPointermove(pointer(200, 400, 100, "mouse", 0))
        swipe.swipeHandlers.onPointermove(pointer(150, 416, 100, "mouse", 0))

        expect(swipe.dragging.value).toBe(false)
        expect(frames).toHaveLength(0)
        expect(onRelease).not.toHaveBeenCalled()
    })

    it("cancels the click of a swipe that has nothing to move, without moving the track", () => {
        const { swipe, onRelease } = setup(false)

        swipe.swipeHandlers.onPointerdown(pointer(300, 0, 100, "mouse"))
        swipe.swipeHandlers.onPointermove(pointer(200, 20, 100, "mouse"))
        swipe.swipeHandlers.onPointerup(pointer(200, 40, 100, "mouse", 0))

        expect(swipe.dragging.value).toBe(false)
        expect(frames).toHaveLength(0)
        expect(onRelease).not.toHaveBeenCalled()
        expect(clickIsCancelled(swipe, 0)).toBe(false)
        expect(clickIsCancelled(swipe)).toBe(true)
        expect(clickIsCancelled(swipe)).toBe(false)
    })

    it("leaves a click that did not swipe alone", () => {
        for (const enabled of [true, false]) {
            const { swipe } = setup(enabled)

            swipe.swipeHandlers.onPointerdown(pointer(300, 0, 100, "mouse"))
            swipe.swipeHandlers.onPointermove(pointer(304, 20, 100, "mouse"))
            swipe.swipeHandlers.onPointerup(pointer(304, 40, 100, "mouse", 0))

            expect(clickIsCancelled(swipe)).toBe(false)
        }
    })

    it("keeps following the first finger when a second one touches and is cancelled", () => {
        const { swipe, onRelease } = setup()
        const second = { ...pointer(100, 30), pointerId: 2 } as PointerEvent

        swipe.swipeHandlers.onPointerdown(pointer(300, 0))
        swipe.swipeHandlers.onPointermove(pointer(250, 20))
        swipe.swipeHandlers.onPointerdown(second)
        swipe.swipeHandlers.onPointercancel(second)
        expect(swipe.dragging.value).toBe(true)

        swipe.swipeHandlers.onPointerup(pointer(200, 400))
        expect(onRelease).toHaveBeenCalledExactlyOnceWith(-92, 0)
    })

    it("settles where the track was left when the browser cancels a drag", () => {
        const { swipe, onRelease } = setup()

        swipe.swipeHandlers.onPointerdown(pointer(300, 0))
        swipe.swipeHandlers.onPointermove(pointer(200, 20))
        swipe.swipeHandlers.onPointercancel(pointer(200, 40))

        expect(onRelease).toHaveBeenCalledWith(-92, 0)
        expect(swipe.dragging.value).toBe(false)
        expect(swipe.dragOffset.value).toBe(0)

        // No click follows a cancelled pointer, so the next click is not swallowed.
        expect(clickIsCancelled(swipe)).toBe(false)
    })

    it("does not release when the browser cancels a pointer that was not dragging", () => {
        const { swipe, onRelease } = setup()

        swipe.swipeHandlers.onPointerdown(pointer(300, 0))
        swipe.swipeHandlers.onPointercancel(pointer(300, 20))

        expect(onRelease).not.toHaveBeenCalled()
    })
})
