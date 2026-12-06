<script setup lang="ts">
// Password field with a show/hide toggle. Attributes such as name, required and aria-describedby pass through to the input.
defineOptions({ inheritAttrs: false })

const model = defineModel<string>({ required: true })
const { id, autocomplete = "current-password", invalid = false } = defineProps<{
    id: string
    autocomplete?: "current-password" | "new-password"
    invalid?: boolean
}>()

// The button's name ("Show password" / "Hide password") already states what it will do, so it carries
// no aria-pressed, which would announce the state a second time.
const visible = ref<boolean>(false)
</script>

<template>
    <div class="relative">
        <input
            :id="id"
            v-model="model"
            v-bind="$attrs"
            :type="visible ? 'text' : 'password'"
            :autocomplete="autocomplete"
            :aria-invalid="invalid || undefined"
            autocapitalize="off"
            spellcheck="false"
            class="ui-field pr-20"
        />
        <button
            type="button"
            class="absolute inset-y-1 right-1 rounded-lg px-3 text-sm font-semibold text-slate-600 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden"
            :aria-controls="id"
            @click="visible = !visible"
        >
            {{ visible ? "Hide" : "Show" }}
            <span class="sr-only">password</span>
        </button>
    </div>
</template>
