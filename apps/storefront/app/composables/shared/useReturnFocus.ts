import type { Ref } from "vue"

// While activeRef is true, focus sits in the container: it moves there once the container is rendered and
// returns to the element that had it before when activeRef turns false or the component unmounts (overlays
// are often rendered with v-if and removed while still open).
//
// Focus is only given back if it is still in the container or was lost to the body. If the shopper (or a
// dialog opened at the same moment) has already moved it somewhere else, it stays there.
export function useReturnFocus(containerRef: Readonly<Ref<HTMLElement | null>>, activeRef: Readonly<Ref<boolean>>, focusContainer: (container: HTMLElement) => void) {
    let returnTo: HTMLElement | undefined

    // The element to return to is read the moment activeRef turns true, before rendering can remove it
    // (for example when another overlay closes in the same update). Focus on the body is nothing to return to.
    function capture(): void {
        const focused = document.activeElement
        returnTo = focused instanceof HTMLElement && focused !== document.body ? focused : undefined
    }

    function release(): void {
        const focused = document.activeElement
        const focusWasLost = !focused || focused === document.body || !!containerRef.value?.contains(focused)

        if (focusWasLost && returnTo?.isConnected) {
            returnTo.focus({ preventScroll: true })
        }

        returnTo = undefined
    }

    if (import.meta.client && activeRef.value) {
        capture()
    }

    watch(
        activeRef,
        (isActive) => {
            if (isActive) {
                capture()
            }
        },
        { flush: "sync" }
    )

    // Runs after rendering, so the container exists when it is focused, including one that renders only
    // after activation (a v-if, a Teleport, or a component that renders after hydration).
    watch(
        [activeRef, containerRef],
        ([isActive, container], [wasActive]) => {
            if (!import.meta.client) {
                return
            }

            if (!isActive) {
                if (wasActive) {
                    release()
                }

                return
            }

            if (container && !container.contains(document.activeElement)) {
                focusContainer(container)
            }
        },
        { immediate: true, flush: "post" }
    )

    onBeforeUnmount(() => {
        if (import.meta.client && activeRef.value) {
            release()
        }
    })
}
