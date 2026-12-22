import { onScopeDispose, ref, type Ref } from "vue"

// A movement must pass this many pixels before it counts as a swipe rather than a tap.
const SWIPE_START_DISTANCE = 8
// The release velocity is measured over the pointer's last movements within this window, so a finger
// that stops before lifting releases with no velocity.
const VELOCITY_WINDOW_MS = 100
// Pulling a track past its first or last item moves it only this fraction of the distance.
const EDGE_RESISTANCE = 0.35

/**
 * How far a track dragged by `offset` moves, when it can still move `back` pixels to the right and `forward` pixels
 * to the left: any pull past that is damped.
 */
export function resistPastEdges(offset: number, back: number, forward: number): number {
    const within = Math.min(Math.max(offset, -forward), back)
    return within + (offset - within) * EDGE_RESISTANCE
}

interface UseHorizontalSwipeOptions {
    // Whether a swipe moves the track, for example only when there is something to move to. When it does not, a
    // swipe still cancels its click.
    enabled: () => boolean
    // Called when a swipe ends, with how far the track was dragged (negative is to the left) and the
    // pointer's horizontal speed when it let go, in pixels per millisecond.
    onRelease: (offset: number, velocity: number) => void
}

interface PointerSample {
    time: number
    x: number
}

/**
 * Horizontal swipe with touch or mouse for a carousel track.
 * Bind `swipeHandlers` to the element (`v-bind`) and give it the ui-swipe-viewport class: its
 * `touch-action: pan-y` has the browser keep vertical scrolling. A touch that starts mostly vertical
 * is ignored. A mouse drag does not scroll the page, so it only has to move sideways far enough.
 * While dragging, `dragOffset` follows the pointer, at most once per frame, and a click that ends a
 * swipe is cancelled so it does not follow the link under it.
 */
export function useHorizontalSwipe(target: Ref<HTMLElement | null>, options: UseHorizontalSwipeOptions) {
    const dragOffset = ref<number>(0)
    const dragging = ref<boolean>(false)
    let pointerId: number | null = null
    let startX = 0
    let startY = 0
    let suppressClick = false
    let samples: PointerSample[] = []
    let frame: number | null = null
    let pendingOffset = 0

    // The track starts moving from where the finger is once the swipe is recognised, instead of
    // jumping by the distance it took to recognise it.
    function offsetAt(clientX: number): number {
        const deltaX = clientX - startX
        return deltaX - Math.sign(deltaX) * Math.min(Math.abs(deltaX), SWIPE_START_DISTANCE)
    }

    function record(time: number, x: number): void {
        samples.push({ time, x })
        samples = samples.filter((sample) => time - sample.time <= VELOCITY_WINDOW_MS)
    }

    function releaseVelocity(): number {
        const first = samples[0]
        const last = samples[samples.length - 1]
        const elapsed = first && last ? last.time - first.time : 0
        return first && last && elapsed > 0 ? (last.x - first.x) / elapsed : 0
    }

    function cancelFrame(): void {
        if (frame !== null) {
            cancelAnimationFrame(frame)
            frame = null
        }
    }

    function onPointerDown(event: PointerEvent): void {
        // A second finger does not take over a drag.
        if (dragging.value || (event.pointerType === "mouse" && event.button !== 0)) {
            return
        }

        pointerId = event.pointerId
        startX = event.clientX
        startY = event.clientY
        dragging.value = false
        suppressClick = false
        samples = [{ time: event.timeStamp, x: event.clientX }]
    }

    function onPointerMove(event: PointerEvent): void {
        if (event.pointerId !== pointerId) {
            return
        }

        // The button was released outside the element before a drag captured the pointer, so no pointerup came.
        if (event.pointerType === "mouse" && event.buttons === 0) {
            settle()
            return
        }

        const deltaX = event.clientX - startX
        const deltaY = event.clientY - startY

        if (!dragging.value) {
            // Leave a mostly vertical touch to the page's scrolling. A mouse has none to leave room for, and a hand
            // on it rarely moves in a straight line.
            if (event.pointerType !== "mouse" && Math.abs(deltaY) >= SWIPE_START_DISTANCE && Math.abs(deltaY) > Math.abs(deltaX)) {
                pointerId = null
                return
            }

            if (Math.abs(deltaX) < SWIPE_START_DISTANCE) {
                return
            }

            suppressClick = true

            if (!options.enabled()) {
                pointerId = null
                return
            }

            dragging.value = true
            target.value?.setPointerCapture?.(event.pointerId)
        }

        record(event.timeStamp, event.clientX)

        // Touch screens can report movements more often than the screen redraws; render the latest once per frame.
        pendingOffset = offsetAt(event.clientX)
        frame ??= requestAnimationFrame(() => {
            frame = null
            dragOffset.value = pendingOffset
        })
    }

    function onPointerUp(event: PointerEvent): void {
        if (event.pointerId !== pointerId) {
            return
        }

        if (dragging.value) {
            record(event.timeStamp, event.clientX)
            options.onRelease(offsetAt(event.clientX), releaseVelocity())
        }

        cancelSwipe()
    }

    // The browser can take the pointer away mid-drag (for example to start its own drag of a link or image,
    // or for a system gesture). No click follows.
    function onPointerCancel(event: PointerEvent): void {
        if (event.pointerId === pointerId) {
            suppressClick = false
            settle()
        }
    }

    // Ends a drag that got no pointerup where the track was left, rather than jumping back to the start.
    function settle(): void {
        if (dragging.value) {
            options.onRelease(pendingOffset, 0)
        }

        cancelSwipe()
    }

    function cancelSwipe(): void {
        cancelFrame()
        pointerId = null
        dragging.value = false
        dragOffset.value = 0
        samples = []
    }

    function onClickCapture(event: MouseEvent): void {
        // A click without a pointer (detail 0), such as Enter on a link, is never the end of a swipe.
        if (suppressClick && event.detail > 0) {
            suppressClick = false
            event.preventDefault()
            event.stopPropagation()
        }
    }

    onScopeDispose(cancelFrame)

    return {
        dragOffset,
        dragging,
        swipeHandlers: {
            onPointerdown: onPointerDown,
            onPointermove: onPointerMove,
            onPointerup: onPointerUp,
            onPointercancel: onPointerCancel,
            onClickCapture,
            // Links and images would otherwise start the browser's own drag.
            onDragstart: (event: DragEvent) => event.preventDefault()
        }
    }
}
