import type { Ref } from "vue"

// While activeRef is true, focus sits in the container: it moves there once the container is rendered and
// returns to the element that had it before when activeRef turns false or the component unmounts (overlays
// are often rendered with v-if and removed while still open).
//
// Focus is only given back if it is still in the container or was lost to the body. If the shopper (or a
// dialog opened at the same moment) has already moved it somewhere else, it stays there.
export function useReturnFocus(containerRef: Ref<HTMLElement | null>, activeRef: Ref<boolean>, focusContainer: (container: HTMLElement) => void) {
    let active = false
    let returnTo: HTMLElement | undefined

    function release(): void {
        if (!active) {
            return
        }

        active = false
        const focused = document.activeElement
        const focusWasLost = !focused || focused === document.body || !!containerRef.value?.contains(focused)

        if (focusWasLost && returnTo?.isConnected) {
            returnTo.focus({ preventScroll: true })
        }

        returnTo = undefined
    }

    // Runs after rendering, so the container exists when it is focused, including one that renders only
    // after activation (a v-if, a Teleport, or a component that renders after hydration).
    watch(
        [activeRef, containerRef],
        ([isActive, container]) => {
            if (!import.meta.client) {
                return
            }

            if (!isActive) {
                release()
                return
            }

            if (!active) {
                active = true
                returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
            }

            if (container && !container.contains(document.activeElement)) {
                focusContainer(container)
            }
        },
        { immediate: true, flush: "post" }
    )

    onBeforeUnmount(release)
}
