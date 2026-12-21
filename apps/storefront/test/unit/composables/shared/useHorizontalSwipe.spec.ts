import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { effectScope, ref } from "vue"

import { useHorizontalSwipe } from "~/composables/shared/useHorizontalSwipe"

function pointer(clientX: number, timeStamp: number, clientY = 100) {
    return { pointerId: 1, pointerType: "touch", button: 0, clientX, clientY, timeStamp } as PointerEvent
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

        swipe.onPointerDown(pointer(300, 0))
        swipe.onPointerMove(pointer(290, 16))
        frames.shift()?.(0)

        expect(swipe.dragging.value).toBe(true)
        expect(swipe.dragOffset.value).toBe(-2)
    })

    it("renders the latest position once per frame", () => {
        const { swipe } = setup()

        swipe.onPointerDown(pointer(300, 0))
        swipe.onPointerMove(pointer(280, 8))
        swipe.onPointerMove(pointer(260, 12))

        expect(frames).toHaveLength(1)
        frames.shift()?.(0)
        expect(swipe.dragOffset.value).toBe(-32)
    })

    it("releases with the pointer's recent speed", () => {
        const { swipe, onRelease } = setup()

        swipe.onPointerDown(pointer(300, 0))
        swipe.onPointerMove(pointer(250, 20))
        swipe.onPointerMove(pointer(200, 40))
        swipe.onPointerUp(pointer(150, 60))

        expect(onRelease).toHaveBeenCalledWith(-142, -2.5)
        expect(swipe.dragOffset.value).toBe(0)
    })

    it("releases with no speed when the finger stopped before lifting", () => {
        const { swipe, onRelease } = setup()

        swipe.onPointerDown(pointer(300, 0))
        swipe.onPointerMove(pointer(200, 20))
        swipe.onPointerUp(pointer(200, 400))

        expect(onRelease).toHaveBeenCalledWith(-92, 0)
    })

    it("ignores a movement that starts mostly vertical", () => {
        const { swipe, onRelease } = setup()

        swipe.onPointerDown(pointer(300, 0))
        swipe.onPointerMove(pointer(295, 16, 140))
        swipe.onPointerUp(pointer(200, 40, 140))

        expect(swipe.dragging.value).toBe(false)
        expect(onRelease).not.toHaveBeenCalled()
    })
})
