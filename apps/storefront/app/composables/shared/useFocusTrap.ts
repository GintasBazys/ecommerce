import type { Ref } from "vue"

type FocusTrapOptions = {
    onEscape?: () => void
}

type ActiveTrap = {
    onKeydown: (event: KeyboardEvent) => void
}

const focusableSelector =
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Open traps, innermost last. Only the innermost one handles keys, so a dialog opened over another
// keeps Tab and Escape to itself.
const activeTraps: ActiveTrap[] = []

function onDocumentKeydown(event: KeyboardEvent): void {
    activeTraps.at(-1)?.onKeydown(event)
}

// Focusable elements in DOM order, without ones that are hidden (display: none or visibility: hidden, such as
// a control shown only at another breakpoint): focusing one of those does nothing and would break the trap.
function getFocusableElements(container: HTMLElement): HTMLElement[] {
    return Array.from(container.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (element) =>
            !element.hasAttribute("disabled") &&
            element.getAttribute("aria-hidden") !== "true" &&
            (typeof element.checkVisibility !== "function" || element.checkVisibility({ visibilityProperty: true }))
    )
}

// Keeps Tab and Shift+Tab inside the container. Focus that has left it (for example when the focused
// element was removed and focus fell to the body) is brought back to the first or last element.
function trapTabKey(event: KeyboardEvent, container: HTMLElement): void {
    const focusableElements = getFocusableElements(container)
    const firstElement = focusableElements[0]
    const lastElement = focusableElements.at(-1)

    if (!firstElement || !lastElement) {
        event.preventDefault()
        container.focus()
        return
    }

    const activeElement = document.activeElement

    if (!container.contains(activeElement)) {
        event.preventDefault()
        ;(event.shiftKey ? lastElement : firstElement).focus()
        return
    }

    if (event.shiftKey && (activeElement === firstElement || activeElement === container)) {
        event.preventDefault()
        lastElement.focus()
        return
    }

    if (!event.shiftKey && activeElement === lastElement) {
        event.preventDefault()
        firstElement.focus()
    }
}

// Moves focus into the container: its [data-autofocus] element, else its first focusable element, else itself.
function focusInitialElement(container: HTMLElement): void {
    const target = container.querySelector<HTMLElement>("[data-autofocus]") ?? getFocusableElements(container)[0] ?? container
    target.focus()
}

// The element that has focus now, to give it back later with restoreFocus.
export function captureFocus(): HTMLElement | undefined {
    return document.activeElement instanceof HTMLElement ? document.activeElement : undefined
}

// Returns focus to an element captured earlier, if it is still on the page.
export function restoreFocus(element: HTMLElement | undefined): void {
    if (element?.isConnected) {
        element.focus({ preventScroll: true })
    }
}

// Keeps keyboard focus inside the container while activeRef is true: focus moves in when it activates, Tab
// cycles within it, Escape calls onEscape, and focus returns to where it was when it deactivates. Containers
// are often rendered with v-if and unmounted while still active, so unmounting deactivates the trap too.
export function useFocusTrap(containerRef: Ref<HTMLElement | null>, activeRef: Ref<boolean>, options: FocusTrapOptions = {}) {
    let previousFocusedElement: HTMLElement | undefined

    const trap: ActiveTrap = {
        onKeydown(event) {
            if (event.key === "Escape") {
                event.preventDefault()
                options.onEscape?.()
                return
            }

            if (event.key === "Tab" && containerRef.value) {
                trapTabKey(event, containerRef.value)
            }
        }
    }

    function activate(): void {
        previousFocusedElement = captureFocus()

        if (!activeTraps.length) {
            document.addEventListener("keydown", onDocumentKeydown)
        }

        activeTraps.push(trap)
    }

    function deactivate(): void {
        const index = activeTraps.indexOf(trap)

        if (index === -1) {
            return
        }

        activeTraps.splice(index, 1)

        if (!activeTraps.length) {
            document.removeEventListener("keydown", onDocumentKeydown)
        }

        restoreFocus(previousFocusedElement)
        previousFocusedElement = undefined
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
                deactivate()
                return
            }

            if (!activeTraps.includes(trap)) {
                activate()
            }

            if (container && !container.contains(document.activeElement)) {
                focusInitialElement(container)
            }
        },
        { immediate: true, flush: "post" }
    )

    onBeforeUnmount(() => {
        if (import.meta.client) {
            deactivate()
        }
    })
}
