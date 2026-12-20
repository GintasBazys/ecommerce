<script setup lang="ts">
import NuxtImage from "~/components/Shared/NuxtImage.vue"

// A decorative category thumbnail that fills its parent. Without an image, or when it fails to load, it
// shows the category's initial, sized by the parent's font size.
const { name, imageUrl = null, size, sizes = undefined } = defineProps<{
    name: string
    imageUrl?: string | null
    // Intrinsic width and height in pixels.
    size: number
    sizes?: string
}>()

const failed = ref(false)
const imageRef = useTemplateRef<InstanceType<typeof NuxtImage>>("imageRef")
const hydrating = useNuxtApp().isHydrating

// A server-rendered image can fail before hydration attaches the error listener, so check it once on mount.
onMounted(() => {
    const image: unknown = imageRef.value?.$el
    if (hydrating && image instanceof HTMLImageElement && image.complete && image.naturalWidth === 0) {
        failed.value = true
    }
})
</script>

<template>
    <NuxtImage
        v-if="imageUrl && !failed"
        ref="imageRef"
        :src="imageUrl"
        alt=""
        :width="size"
        :height="size"
        :sizes="sizes"
        loading="lazy"
        class="h-full w-full object-cover"
        @error="failed = true"
    />
    <span v-else class="flex h-full w-full items-center justify-center font-bold text-slate-400" aria-hidden="true">{{ name.charAt(0) }}</span>
</template>
