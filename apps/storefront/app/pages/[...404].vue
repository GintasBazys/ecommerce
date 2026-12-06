<script setup lang="ts">
import NotFoundPageContent from "~/components/Shared/NotFoundPageContent.vue"

const route = useRoute()
</script>

<template>
    <NotFoundPageContent :requested-path="route.path" />
</template>
