import type { Ref } from "vue"

type FocusTrapOptions = {
    onEscape?: () => void
}

const focusableSelector =
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Focusable elements in DOM order, without ones that are hidden (display: none or visibility: hidden, such as
// a control shown only at another breakpoint): focusing one of those does nothing and would break the trap.
export function getFocusableElements(container: HTMLElement | null | undefined): HTMLElement[] {
    if (!container) {
        return []
    }

    return Array.from(container.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (element) =>
            !element.hasAttribute("disabled") &&
            element.getAttribute("aria-hidden") !== "true" &&
            (typeof element.checkVisibility !== "function" || element.checkVisibility({ visibilityProperty: true }))
    )
}

// Keeps Tab and Shift+Tab inside the container. Focus that has left it (for example when the focused
// element was removed) is brought back to the first or last element instead of escaping to the page.
export function trapTabKey(event: KeyboardEvent, container: HTMLElement | null | undefined): void {
    if (event.key !== "Tab" || !container) {
        return
    }

    const focusableElements = getFocusableElements(container)
    const firstElement = focusableElements[0]
    const lastElement = focusableElements[focusableElements.length - 1]

    if (!firstElement || !lastElement) {
        event.preventDefault()
        container.focus()
        return
    }

    const activeElement = document.activeElement

    if (!(activeElement instanceof Node) || !container.contains(activeElement)) {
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
export function focusInitialElement(container: HTMLElement | null | undefined): void {
    const autofocusElement = container?.querySelector<HTMLElement>("[data-autofocus]")

    if (autofocusElement) {
        autofocusElement.focus()
        return
    }

    const firstElement = getFocusableElements(container)[0]

    if (firstElement) {
        firstElement.focus()
        return
    }

    container?.focus()
}

// Returns focus to the element that had it before the trap opened, if it is still on the page.
export function restoreFocus(element: HTMLElement | undefined): void {
    if (element?.isConnected) {
        element.focus({ preventScroll: true })
    }
}

export function useFocusTrap(containerRef: Ref<HTMLElement | null>, activeRef: Ref<boolean>, options: FocusTrapOptions = {}) {
    const previousFocusedElement = shallowRef<HTMLElement>()

    function onKeydown(event: KeyboardEvent): void {
        if (!activeRef.value) {
            return
        }

        if (event.key === "Escape") {
            event.preventDefault()
            options.onEscape?.()
            return
        }

        trapTabKey(event, containerRef.value)
    }

    function activate(): void {
        previousFocusedElement.value = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
        document.addEventListener("keydown", onKeydown)
    }

    function deactivate(): void {
        document.removeEventListener("keydown", onKeydown)
        restoreFocus(previousFocusedElement.value)
        previousFocusedElement.value = undefined
    }

    watch(activeRef, async (isActive) => {
        if (!import.meta.client) {
            return
        }

        if (isActive) {
            activate()
            await nextTick()
            focusInitialElement(containerRef.value)
            return
        }

        deactivate()
    }, { immediate: true })

    // The container can be wrapped in a v-if, which unmounts it while still active: return focus then too.
    // The container may also render after this runs (for example after hydration), so focus it once it exists.
    watch(containerRef, (container) => {
        if (container && activeRef.value && !container.contains(document.activeElement)) {
            focusInitialElement(container)
        }
    })

    onBeforeUnmount(() => {
        if (import.meta.client && activeRef.value) {
            deactivate()
        }
    })
}
