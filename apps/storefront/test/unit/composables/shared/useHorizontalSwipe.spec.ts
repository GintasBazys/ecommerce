import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { effectScope, ref } from "vue"

import { useHorizontalSwipe } from "~/composables/shared/useHorizontalSwipe"

function pointer(clientX: number, timeStamp: number, clientY = 100, pointerType = "touch") {
    return { pointerId: 1, pointerType, button: 0, clientX, clientY, timeStamp } as PointerEvent
}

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

    function setup() {
        const onRelease = vi.fn<(offset: number, velocity: number) => void>()
        const scope = effectScope()
        const swipe = scope.run(() => useHorizontalSwipe(ref(null), { enabled: () => true, onRelease }))!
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

    it("settles where the track was left when the browser cancels a drag", () => {
        const { swipe, onRelease } = setup()

        swipe.swipeHandlers.onPointerdown(pointer(300, 0))
        swipe.swipeHandlers.onPointermove(pointer(200, 20))
        swipe.swipeHandlers.onPointercancel(pointer(200, 40))

        expect(onRelease).toHaveBeenCalledWith(-92, 0)
        expect(swipe.dragging.value).toBe(false)
        expect(swipe.dragOffset.value).toBe(0)

        // No click follows a cancelled pointer, so the next click is not swallowed.
        const click = { preventDefault: vi.fn(), stopPropagation: vi.fn() } as unknown as MouseEvent
        swipe.swipeHandlers.onClickCapture(click)
        expect(click.preventDefault).not.toHaveBeenCalled()
    })

    it("does not release when the browser cancels a pointer that was not dragging", () => {
        const { swipe, onRelease } = setup()

        swipe.swipeHandlers.onPointerdown(pointer(300, 0))
        swipe.swipeHandlers.onPointercancel(pointer(300, 20))

        expect(onRelease).not.toHaveBeenCalled()
    })
})
