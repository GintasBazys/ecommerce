import { computed, useAttrs } from "vue"

// Splits a field component's fallthrough attributes (it sets `inheritAttrs: false`): `class` styles the
// FormField wrapper, a caller's `aria-describedby` joins FormField's own ids, and everything else
// (name, type, autocomplete, listeners…) goes on the control.
export function useFieldAttrs() {
    const attrs = useAttrs()

    const wrapperClass = computed(() => attrs.class)
    const describedBy = computed<string | undefined>(() =>
        typeof attrs["aria-describedby"] === "string" ? attrs["aria-describedby"] : undefined
    )
    const controlAttrs = computed(() => {
        const { class: _class, "aria-describedby": _describedBy, ...rest } = attrs

        return rest
    })

    return { wrapperClass, describedBy, controlAttrs }
}
