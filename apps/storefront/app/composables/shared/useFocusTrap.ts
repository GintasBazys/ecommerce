import type { Ref } from "vue"

import { useReturnFocus } from "~/composables/shared/useReturnFocus"

type FocusTrapOptions = {
    // Called on Escape. Leave it out when Escape should not close the overlay.
    onEscape?: () => void
}

type KeyHandler = (event: KeyboardEvent) => void

const focusableSelector =
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Key handlers of the open traps, innermost last. Only the innermost one handles keys, so a dialog opened
// over another keeps Tab and Escape to itself.
const trapStack: KeyHandler[] = []

function onDocumentKeydown(event: KeyboardEvent): void {
    // A control inside the overlay that used the key itself (a combobox closing its list on Escape) wins.
    if (!event.defaultPrevented) {
        trapStack.at(-1)?.(event)
    }
}

// Focusable elements in DOM order, without ones that are hidden (display: none or visibility: hidden, such as
// a control shown only at another breakpoint): focusing one of those does nothing and would break the trap.
function getFocusableElements(container: HTMLElement): HTMLElement[] {
    return Array.from(container.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (element) =>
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

// Keeps keyboard focus inside the container while activeRef is true: focus moves in and comes back
// afterwards (see useReturnFocus), Tab cycles within the container, and Escape calls onEscape.
export function useFocusTrap(containerRef: Ref<HTMLElement | null>, activeRef: Ref<boolean>, options: FocusTrapOptions = {}) {
    const handleKeydown: KeyHandler = (event) => {
        if (event.key === "Escape" && options.onEscape) {
            event.preventDefault()
            options.onEscape()
        } else if (event.key === "Tab" && containerRef.value) {
            trapTabKey(event, containerRef.value)
        }
    }

    function addToStack(): void {
        if (trapStack.includes(handleKeydown)) {
            return
        }

        if (!trapStack.length) {
            document.addEventListener("keydown", onDocumentKeydown)
        }

        trapStack.push(handleKeydown)
    }

    function removeFromStack(): void {
        const index = trapStack.indexOf(handleKeydown)

        if (index === -1) {
            return
        }

        trapStack.splice(index, 1)

        if (!trapStack.length) {
            document.removeEventListener("keydown", onDocumentKeydown)
        }
    }

    watch(
        activeRef,
        (isActive) => {
            if (import.meta.client) {
                ;(isActive ? addToStack : removeFromStack)()
            }
        },
        { immediate: true }
    )

    onBeforeUnmount(removeFromStack)

    useReturnFocus(containerRef, activeRef, focusInitialElement)
}
