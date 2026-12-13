import type { Ref } from "vue"

// Body styles the lock overrides and restores.
type BodyLockProperty = "overflow" | "touchAction" | "position" | "top" | "left" | "right" | "width"
const BODY_LOCK_PROPERTIES: BodyLockProperty[] = ["overflow", "touchAction", "position", "top", "left", "right", "width"]

// One lock shared by every overlay: the body is pinned when the first one opens and released when the last
// one closes, so an overlay closing over another never unlocks the page underneath.
let lockCount = 0
let savedStyle: Partial<Record<BodyLockProperty, string>> = {}
let savedScrollY = 0

// iOS Safari ignores overflow: hidden on the body while the page is scrolled, so the page could still move and
// shift a fixed overlay off the top of the screen. Pinning the body at its scroll position stops that everywhere.
function lock(): void {
    if (lockCount++ > 0) {
        return
    }

    const style = document.body.style
    savedScrollY = window.scrollY
    savedStyle = Object.fromEntries(BODY_LOCK_PROPERTIES.map((property) => [property, style[property]]))
    Object.assign(style, { overflow: "hidden", touchAction: "none", position: "fixed", top: `-${savedScrollY}px`, left: "0", right: "0", width: "100%" })
}

function unlock(): void {
    if (lockCount === 0 || --lockCount > 0) {
        return
    }

    const style = document.body.style

    for (const property of BODY_LOCK_PROPERTIES) {
        style[property] = savedStyle[property] ?? ""
    }

    window.scrollTo({ top: savedScrollY, behavior: "instant" })
}

// Stops the page behind an overlay from scrolling while activeRef is true, and releases on unmount.
export function useBodyScrollLock(activeRef: Readonly<Ref<boolean>>) {
    let locked = false

    function sync(shouldLock: boolean): void {
        if (!import.meta.client || shouldLock === locked) {
            return
        }

        locked = shouldLock

        if (shouldLock) {
            lock()
        } else {
            unlock()
        }
    }

    onMounted(() => sync(activeRef.value))
    watch(activeRef, sync)
    onBeforeUnmount(() => sync(false))
}
