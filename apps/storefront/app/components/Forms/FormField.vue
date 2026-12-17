<script setup lang="ts">
// Relative path: the SFC compiler resolves defineProps types itself and does not know the `~` alias.
import type { FieldProps } from "../../types/forms"

// The label, hint and error around one form control. The default slot renders the control and receives
// `{ id, describedBy, invalid }` to bind as `:id`, `:aria-describedby` and `:aria-invalid`, so every
// field wires accessibility the same way. Use it directly for controls without their own field
// component (selects, custom inputs); BaseInput and PasswordInput are built on it.
const {
    id,
    label,
    error = "",
    hint = "",
    optional = false,
    invalid = false,
    announceError = false,
    describedBy = undefined
} = defineProps<
    FieldProps & {
        // Ids of other elements that describe the control, such as a message shared by several fields.
        describedBy?: string
    }
>()

defineSlots<{
    default(props: { id: string; describedBy: string | undefined; invalid: true | undefined }): unknown
    // Content beside the label, such as a "Forgot password?" link.
    "label-action"?(): unknown
    // Rich error content (links); shown only while `error` is set.
    error?(): unknown
}>()

const hintId = computed<string>(() => `${id}-hint`)
const errorId = computed<string>(() => `${id}-error`)
const controlDescribedBy = computed<string | undefined>(
    () => [describedBy, hint ? hintId.value : "", error ? errorId.value : ""].filter(Boolean).join(" ") || undefined
)
const controlInvalid = computed<true | undefined>(() => (invalid || Boolean(error) ? true : undefined))
</script>

<template>
    <div>
        <div v-if="$slots['label-action']" class="mb-1.5 flex items-center justify-between gap-3">
            <label :for="id" class="ui-label mb-0">
                {{ label }}<span v-if="optional" class="text-ink-subtle font-normal">{{ ` ${$t("common.optionalSuffix")}` }}</span>
            </label>
            <slot name="label-action" />
        </div>
        <label v-else :for="id" class="ui-label">
            {{ label }}<span v-if="optional" class="text-ink-subtle font-normal">{{ ` ${$t("common.optionalSuffix")}` }}</span>
        </label>

        <slot :id="id" :described-by="controlDescribedBy" :invalid="controlInvalid" />

        <p v-if="hint" :id="hintId" class="text-ink-subtle mt-1.5 text-sm">{{ hint }}</p>
        <p v-if="error" :id="errorId" class="text-danger-700 mt-1.5 text-sm" :role="announceError ? 'alert' : undefined">
            <slot name="error">{{ error }}</slot>
        </p>
    </div>
</template>
