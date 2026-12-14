<script setup lang="ts">
// Labelled text field on the shared `ui-field` style. It wires the label and the error message to the
// control (aria-invalid, aria-describedby), so callers only pass `error` text; `optional` adds a muted
// "(optional)" to the label. `class` styles the wrapper (grid placement); other native attributes (name,
// type, placeholder, required, autocomplete, aria-describedby…) pass through to the control.
// `multiline` renders a textarea. `v-model.trim` works through Vue's own model modifiers.
defineOptions({ inheritAttrs: false })

const model = defineModel<string>({ required: true })
const {
    id,
    label,
    error = "",
    optional = false,
    multiline = false
} = defineProps<{
    id: string
    label: string
    error?: string
    optional?: boolean
    multiline?: boolean
}>()

const attrs = useAttrs()
const controlAttrs = computed(() => {
    const { class: _class, "aria-describedby": _describedBy, ...rest } = attrs

    return rest
})

const errorId = computed<string>(() => `${id}-error`)
// A caller's own description (for example shared help text) is kept alongside the error.
const describedBy = computed<string | undefined>(() => {
    const ids = [attrs["aria-describedby"], error ? errorId.value : ""].filter((value) => typeof value === "string" && value)

    return ids.join(" ") || undefined
})
</script>

<template>
    <div :class="attrs.class">
        <label :for="id" class="ui-label">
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
        <p v-if="error" :id="errorId" class="text-danger-700 mt-1.5 text-sm">{{ error }}</p>
    </div>
</template>
