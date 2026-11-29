<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Game } from '@/types'
import { gameIconUrl, hashHue, initials } from '@/utils'

const props = withDefaults(
  defineProps<{
    game: Pick<Game, 'id' | 'name' | 'icon'>
    size?: number
    radius?: number
  }>(),
  { size: 36, radius: 8 },
)

const failed = ref(false)
const url = computed(() => gameIconUrl(props.game, props.size > 64 ? 256 : 128))
const label = computed(() => initials(props.game.name) || '?')
const hue = computed(() => hashHue(props.game.id))
const style = computed(() => ({
  '--art-size': `${props.size}px`,
  '--art-radius': `${props.radius}px`,
  '--art-hue': String(hue.value),
}))

watch(url, () => {
  failed.value = false
})
</script>

<template>
  <div class="game-art" :style="style" aria-hidden="true">
    <img
      v-if="url && !failed"
      :src="url"
      alt=""
      loading="lazy"
      decoding="async"
      draggable="false"
      @error="failed = true"
    />
    <span v-else class="initials">{{ label }}</span>
  </div>
</template>

<style scoped>
.game-art {
  position: relative;
  display: grid;
  width: var(--art-size);
  height: var(--art-size);
  flex: none;
  place-items: center;
  overflow: hidden;
  border-radius: var(--art-radius);
  color: var(--text);
  background: hsl(var(--art-hue) 22% 27%);
}

.game-art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.initials {
  font-size: calc(var(--art-size) * 0.3);
  font-weight: 600;
  letter-spacing: -0.03em;
}
</style>
