<script setup lang="ts">
// Relative path: the SFC compiler resolves defineProps types itself and does not know the `~` alias.
import type { FieldProps } from "../../types/forms"

import FormField from "~/components/Forms/FormField.vue"
import { useFieldAttrs } from "~/composables/forms/useFieldAttrs"
import { PASSWORD_RULES_ATTRIBUTE } from "~~/shared/validation"

// Labelled password field with a show/hide toggle, on the same FormField contract as BaseInput (label,
// hint, error, `label-action` slot for a "Forgot password?" link). `class` styles the wrapper; other
// attributes such as name, required and aria-describedby pass through to the input.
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
    autocomplete = "current-password"
} = defineProps<FieldProps & { autocomplete?: "current-password" | "new-password" }>()

defineSlots<{
    "label-action"?(): unknown
}>()

const { wrapperClass, describedBy, controlAttrs } = useFieldAttrs()

// The button's name ("Show password" / "Hide password") already states what it will do, so it carries
// no aria-pressed, which would announce the state a second time.
const visible = ref<boolean>(false)
const input = useTemplateRef<HTMLInputElement>("input")

function toggleVisible(): void {
    visible.value = !visible.value

    // Safari keeps a password it generated ("Use Strong Password") masked even as type="text" until the
    // value is set from script, which drops its strong-password state. The value itself is unchanged.
    const element = input.value
    if (visible.value && element?.value) {
        const value = element.value
        element.value = ""
        element.value = value
    }
}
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
        <template #default="field">
            <div class="relative">
                <input
                    :id="field.id"
                    ref="input"
                    v-model="model"
                    v-bind="controlAttrs"
                    :type="visible ? 'text' : 'password'"
                    :autocomplete="autocomplete"
                    :passwordrules="autocomplete === 'new-password' ? PASSWORD_RULES_ATTRIBUTE : undefined"
                    :aria-invalid="field.invalid"
                    :aria-describedby="field.describedBy"
                    autocapitalize="off"
                    spellcheck="false"
                    class="ui-field pr-20"
                />
                <button
                    type="button"
                    class="text-ink-muted hover:text-ink-primary focus-visible:ring-focus absolute inset-y-1 right-1 rounded-lg px-3 text-sm font-semibold focus-visible:ring-2 focus-visible:outline-hidden"
                    :aria-controls="field.id"
                    @click="toggleVisible"
                >
                    {{ visible ? $t("passwordInput.hide") : $t("passwordInput.show") }}
                    <span class="sr-only">{{ $t("passwordInput.password") }}</span>
                </button>
            </div>
        </template>
    </FormField>
</template>
