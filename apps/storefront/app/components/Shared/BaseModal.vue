<script setup lang="ts">
import BaseButton from "~/components/Shared/BaseButton.vue"
import { focusInitialElement, restoreFocus, trapTabKey } from "~/composables/shared/useFocusTrap"

defineOptions({ inheritAttrs: false })

type ModalSize = "sm" | "md" | "lg"
// center: a dialog in the middle; sheet: slides up from the bottom on small screens;
// drawer: a full-height panel on the right edge at every width (the size is ignored).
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
        closeOnEscape?: boolean
        showCloseButton?: boolean
    }>(),
    {
        titleId: undefined,
        descriptionId: undefined,
        ariaLabel: undefined,
        overlayClass: "",
        closeLabel: "Close dialog",
        panelClass: "",
        contentClass: "",
        size: "md",
        mobileMode: "center",
        closeOnBackdrop: true,
        closeOnEscape: true,
        showCloseButton: true
    }
)

const emit = defineEmits<{
    close: []
}>()

// Body styles the scroll lock overrides and restores.
type BodyLockProperty = "overflow" | "touchAction" | "position" | "top" | "left" | "right" | "width"
const BODY_LOCK_PROPERTIES: BodyLockProperty[] = ["overflow", "touchAction", "position", "top", "left", "right", "width"]

const panelRef = useTemplateRef<HTMLElement>("panel")
const backdropPointerStarted = ref<boolean>(false)
const previousFocusedElement = shallowRef<HTMLElement>()
const previousBodyStyle = ref<Partial<Record<BodyLockProperty, string>>>({})
const lockedScrollY = ref<number>(0)

const sizeClass = computed<string>(() => {
    if (props.size === "sm") {
        return "max-w-xl"
    }

    if (props.size === "lg") {
        return "max-w-3xl"
    }

    return "max-w-2xl"
})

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
        return "relative flex h-full w-full max-w-sm flex-col overflow-hidden bg-white shadow-2xl"
    }

    const radius = props.mobileMode === "sheet" ? "rounded-t-3xl sm:rounded-3xl" : "rounded-3xl"

    return `relative flex max-h-full min-h-0 w-full flex-col overflow-hidden border border-slate-200 bg-white shadow-2xl ${radius} ${sizeClass.value}`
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

function onKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape" && props.closeOnEscape) {
        event.preventDefault()
        close()
        return
    }

    trapTabKey(event, panelRef.value)
}

// iOS Safari ignores overflow: hidden on the body while the page is scrolled, so the page could still move and
// shift the fixed overlay off the top of the screen. Pinning the body at its scroll position stops that everywhere.
function lockBodyScroll(): void {
    const style = document.body.style
    lockedScrollY.value = window.scrollY
    previousBodyStyle.value = Object.fromEntries(BODY_LOCK_PROPERTIES.map((property) => [property, style[property]]))
    style.overflow = "hidden"
    style.touchAction = "none"
    style.position = "fixed"
    style.top = `-${lockedScrollY.value}px`
    style.left = "0"
    style.right = "0"
    style.width = "100%"
}

function unlockBodyScroll(): void {
    const style = document.body.style

    for (const property of BODY_LOCK_PROPERTIES) {
        style[property] = previousBodyStyle.value[property] ?? ""
    }

    window.scrollTo({ top: lockedScrollY.value, behavior: "instant" })
}

async function activate(): Promise<void> {
    previousFocusedElement.value = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
    lockBodyScroll()
    await nextTick()
    focusInitialElement(panelRef.value)
}

function deactivate(): void {
    unlockBodyScroll()
    restoreFocus(previousFocusedElement.value)
    previousFocusedElement.value = undefined
}

watch(model, async (isOpen) => {
    if (!import.meta.client) {
        return
    }

    if (isOpen) {
        await activate()
        return
    }

    deactivate()
})

onMounted(async () => {
    if (model.value) {
        await activate()
    }
})

// Dialogs are often rendered with v-if by their parent, which unmounts them while still open:
// restore the page and the focus then too.
onBeforeUnmount(() => {
    if (import.meta.client && model.value) {
        deactivate()
    }
})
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
                @keydown="onKeydown"
            >
                <BaseButton
                    v-if="showCloseButton"
                    type="button"
                    class="absolute top-4 right-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:outline-hidden motion-reduce:transition-none"
                    :aria-label="closeLabel"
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
