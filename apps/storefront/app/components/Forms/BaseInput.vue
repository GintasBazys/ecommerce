<script setup lang="ts">
// Labelled text field on the shared `ui-field` style. It wires the label, the optional hint and the
// error message to the control (aria-invalid, aria-describedby), so callers only pass `error` text;
// `optional` adds a muted "(optional)" to the label.
// `class` styles the wrapper (grid placement); other native attributes (name, type, placeholder,
// required, autocomplete…) pass through to the control. `multiline` renders a textarea. Supports `v-model.trim`.
defineOptions({ inheritAttrs: false })

const attrs = useAttrs()
const controlAttrs = computed(() => {
    const { class: _class, ...rest } = attrs

    return rest
})

const [model, modifiers] = defineModel<string>({
    required: true,
    set(value: string): string {
        return modifiers.trim ? value.trim() : value
    }
})
const {
    id,
    label,
    hint = "",
    error = "",
    optional = false,
    multiline = false
} = defineProps<{
    id: string
    label: string
    hint?: string
    error?: string
    optional?: boolean
    multiline?: boolean
}>()

const hintId = computed<string>(() => `${id}-hint`)
const errorId = computed<string>(() => `${id}-error`)
const describedBy = computed<string | undefined>(
    () => [hint ? hintId.value : "", error ? errorId.value : ""].filter(Boolean).join(" ") || undefined
)
</script>

<template>
    <div :class="attrs.class">
        <label :for="id" class="text-ink-primary mb-2 block text-sm font-semibold">
            {{ label }}<span v-if="optional" class="text-ink-subtle font-normal"> (optional)</span>
        </label>
        <textarea
            v-if="multiline"
            :id="id"
            v-model="model"
            v-bind="controlAttrs"
            class="ui-field py-3"
            :aria-invalid="Boolean(error) || undefined"
            :aria-describedby="describedBy"
        ></textarea>
        <input v-else :id="id" v-model="model" v-bind="controlAttrs" class="ui-field" :aria-invalid="Boolean(error) || undefined" :aria-describedby="describedBy" />
        <p v-if="hint" :id="hintId" class="text-ink-muted mt-1.5 text-sm">{{ hint }}</p>
        <p v-if="error" :id="errorId" class="text-danger-700 mt-1.5 text-sm">{{ error }}</p>
    </div>
</template>
