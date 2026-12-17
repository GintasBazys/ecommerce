<script setup lang="ts">
import BaseButton from "~/components/Shared/BaseButton.vue"
import { useBodyScrollLock } from "~/composables/shared/useBodyScrollLock"
import { useFocusTrap } from "~/composables/shared/useFocusTrap"

defineOptions({ inheritAttrs: false })

type ModalSize = "sm" | "md" | "lg"
// center: a dialog in the middle; sheet: slides up from the bottom on small screens;
// drawer: a full-height panel on the right edge at every width, as wide as its size allows.
type ModalMobileMode = "center" | "sheet" | "drawer"

const model = defineModel<boolean>({ default: false })

const props = withDefaults(
    defineProps<{
        titleId?: string
        descriptionId?: string
        ariaLabel?: string
        overlayClass?: string
        closeLabel?: string
        panelClass?: string
        contentClass?: string
        size?: ModalSize
        mobileMode?: ModalMobileMode
        closeOnBackdrop?: boolean
        showCloseButton?: boolean
    }>(),
    {
        titleId: undefined,
        descriptionId: undefined,
        ariaLabel: undefined,
        overlayClass: "",
        closeLabel: undefined,
        panelClass: "",
        contentClass: "",
        size: "md",
        mobileMode: "center",
        closeOnBackdrop: true,
        showCloseButton: true
    }
)

const emit = defineEmits<{
    close: []
}>()

const panelRef = useTemplateRef<HTMLElement>("panel")
const backdropPointerStarted = ref<boolean>(false)

const MAX_WIDTH_CLASSES: Record<ModalMobileMode, Record<ModalSize, string>> = {
    center: { sm: "max-w-xl", md: "max-w-2xl", lg: "max-w-3xl" },
    sheet: { sm: "max-w-xl", md: "max-w-2xl", lg: "max-w-3xl" },
    drawer: { sm: "max-w-sm", md: "max-w-md", lg: "max-w-lg" }
}

const sizeClass = computed<string>(() => MAX_WIDTH_CLASSES[props.mobileMode][props.size])

const overlayClass = computed<string>(() => {
    if (props.overlayClass) {
        return `fixed inset-0 flex overflow-hidden ${props.overlayClass}`
    }

    if (props.mobileMode === "drawer") {
        return "fixed inset-0 z-90 flex justify-end overflow-hidden bg-slate-950/45"
    }

    const placement = props.mobileMode === "sheet" ? "items-end sm:items-center sm:justify-center" : "items-center justify-center"

    return `fixed inset-0 z-90 flex overflow-hidden bg-slate-950/55 p-3 sm:p-4 ${placement}`
})

const panelBaseClass = computed<string>(() => {
    if (props.mobileMode === "drawer") {
        return `relative flex h-full w-full flex-col overflow-hidden bg-white shadow-elevated ${sizeClass.value}`
    }

    const radius = props.mobileMode === "sheet" ? "rounded-t-3xl sm:rounded-3xl" : "rounded-3xl"

    return `relative flex max-h-full min-h-0 w-full flex-col overflow-hidden border border-slate-200 bg-white shadow-elevated ${radius} ${sizeClass.value}`
})

function close(): void {
    model.value = false
    emit("close")
}

function onBackdropPointerDown(event: PointerEvent): void {
    backdropPointerStarted.value = event.target === event.currentTarget
}

function onBackdropPointerUp(event: PointerEvent): void {
    if (props.closeOnBackdrop && backdropPointerStarted.value && event.target === event.currentTarget) {
        close()
    }

    backdropPointerStarted.value = false
}

useFocusTrap(panelRef, model, close)
useBodyScrollLock(model)
</script>

<template>
    <Teleport to="body">
        <div v-if="model" :class="overlayClass" @pointerdown="onBackdropPointerDown" @pointerup="onBackdropPointerUp">
            <section
                ref="panel"
                :class="[panelBaseClass, panelClass]"
                role="dialog"
                aria-modal="true"
                :aria-labelledby="titleId"
                :aria-describedby="descriptionId"
                :aria-label="titleId ? undefined : ariaLabel"
                tabindex="-1"
            >
                <BaseButton
                    v-if="showCloseButton"
                    type="button"
                    class="absolute top-4 right-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-ink-subtle transition hover:border-slate-300 hover:text-ink-primary focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden motion-reduce:transition-none"
                    :aria-label="closeLabel ?? $t('common.closeDialog')"
                    @click="close"
                >
                    <span aria-hidden="true" class="text-lg leading-none">×</span>
                </BaseButton>

                <div :class="['min-h-0 flex-1 overflow-y-auto', contentClass]">
                    <slot :close="close" />
                </div>
            </section>
        </div>
    </Teleport>
</template>
