<script setup lang="ts">
import { computed } from 'vue'
import { icons } from '@/icons'

const props = withDefaults(
  defineProps<{
    name: string
    size?: number | string
  }>(),
  { size: 20 },
)

const body = computed(() => icons[props.name] || icons.info)
const dimension = computed(() =>
  typeof props.size === 'number' ? `${props.size}px` : props.size,
)
</script>

<template>
  <svg
    :width="dimension"
    :height="dimension"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class="icon"
    v-html="body"
  />
</template>

<style scoped>
.icon {
  flex: none;
  display: block;
}
</style>
