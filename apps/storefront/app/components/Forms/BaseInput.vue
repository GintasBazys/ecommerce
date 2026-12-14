<script setup lang="ts">
// Relative path: the SFC compiler resolves defineProps types itself and does not know the `~` alias.
import type { FieldProps } from "../../types/forms"

import FormField from "~/components/Forms/FormField.vue"
import { useFieldAttrs } from "~/composables/forms/useFieldAttrs"

// Labelled text field on the shared `ui-field` style; FormField does the label, hint and error wiring
// and its `label-action` and `error` slots pass through. `class` styles the wrapper (grid placement);
// other native attributes (name, type, placeholder, required, autocomplete, aria-describedby…) go on
// the control. `multiline` renders a textarea. `v-model.trim` works through Vue's own model modifiers.
defineOptions({ inheritAttrs: false })

const model = defineModel<string>({ required: true })
const {
    id,
    label,
    error = "",
    hint = "",
    optional = false,
    invalid = false,
    announceError = false,
    multiline = false
} = defineProps<FieldProps & { multiline?: boolean }>()

defineSlots<{
    "label-action"?(): unknown
    error?(): unknown
}>()

const { wrapperClass, describedBy, controlAttrs } = useFieldAttrs()
</script>

<template>
    <FormField
        :id="id"
        :class="wrapperClass"
        :label="label"
        :error="error"
        :hint="hint"
        :optional="optional"
        :invalid="invalid"
        :announce-error="announceError"
        :described-by="describedBy"
    >
        <template v-if="$slots['label-action']" #label-action><slot name="label-action" /></template>
        <template v-if="$slots.error" #error><slot name="error" /></template>
        <template #default="field">
            <textarea
                v-if="multiline"
                :id="field.id"
                v-model="model"
                v-bind="controlAttrs"
                class="ui-field py-3"
                :aria-invalid="field.invalid"
                :aria-describedby="field.describedBy"
            ></textarea>
            <input
                v-else
                :id="field.id"
                v-model="model"
                v-bind="controlAttrs"
                class="ui-field"
                :aria-invalid="field.invalid"
                :aria-describedby="field.describedBy"
            />
        </template>
    </FormField>
</template>
