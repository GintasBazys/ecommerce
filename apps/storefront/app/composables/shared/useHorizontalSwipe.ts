import { ref, type Ref } from "vue"

// A movement must pass this many pixels before it counts as a swipe rather than a tap.
const SWIPE_START_DISTANCE = 8

interface UseHorizontalSwipeOptions {
    // Whether a swipe can start, for example only when there is something to move to.
    enabled: () => boolean
    // Called when a swipe ends, with how far the pointer moved horizontally (negative is to the left).
    onRelease: (offset: number) => void
}

/**
 * Horizontal swipe with touch or mouse for a carousel track.
 * The element should use `touch-action: pan-y` so the browser keeps vertical scrolling;
 * a movement that starts mostly vertical is ignored. While dragging, `dragOffset` follows the
 * pointer, and a click that ends a swipe is cancelled so it does not follow the link under it.
 */
export function useHorizontalSwipe(target: Ref<HTMLElement | null>, options: UseHorizontalSwipeOptions) {
    const dragOffset = ref<number>(0)
    const dragging = ref<boolean>(false)
    let pointerId: number | null = null
    let startX = 0
    let startY = 0
    let suppressClick = false

    function onPointerDown(event: PointerEvent): void {
        if (!options.enabled() || (event.pointerType === "mouse" && event.button !== 0)) {
            return
        }

        pointerId = event.pointerId
        startX = event.clientX
        startY = event.clientY
        dragging.value = false
        suppressClick = false
    }

    function onPointerMove(event: PointerEvent): void {
        if (event.pointerId !== pointerId) {
            return
        }

        const deltaX = event.clientX - startX
        const deltaY = event.clientY - startY

        if (!dragging.value) {
            if (Math.abs(deltaX) < SWIPE_START_DISTANCE && Math.abs(deltaY) < SWIPE_START_DISTANCE) {
                return
            }

            if (Math.abs(deltaY) > Math.abs(deltaX)) {
                pointerId = null
                return
            }

            dragging.value = true
            target.value?.setPointerCapture?.(event.pointerId)
        }

        dragOffset.value = deltaX
    }

    function onPointerUp(event: PointerEvent): void {
        if (event.pointerId !== pointerId) {
            return
        }

        if (dragging.value) {
            options.onRelease(dragOffset.value)
            suppressClick = true
        }

        cancelSwipe()
    }

    function cancelSwipe(): void {
        pointerId = null
        dragging.value = false
        dragOffset.value = 0
    }

    function onClickCapture(event: MouseEvent): void {
        if (suppressClick) {
            suppressClick = false
            event.preventDefault()
            event.stopPropagation()
        }
    }

    return {
        dragOffset,
        dragging,
        onPointerDown,
        onPointerMove,
        onPointerUp,
        onPointerCancel: cancelSwipe,
        onClickCapture
    }
}
