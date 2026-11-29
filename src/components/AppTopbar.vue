<script setup lang="ts">
import { computed } from 'vue'
import Icon from './Icon.vue'
import { openSearch, refreshGames, state, stopAllSessions } from '@/store'

const PAGE_LABELS = {
  board: 'Library',
  activity: 'Activity',
  settings: 'Settings',
} as const

const pageLabel = computed(() => PAGE_LABELS[state.page])
const stoppingAll = computed(() => state.busyKey === 'all')
</script>

<template>
  <header class="titlebar">
    <div class="titlebar-left">
      <strong>{{ pageLabel }}</strong>
    </div>

    <div class="titlebar-right">
      <div v-if="state.sessions.length" class="running-status">
        <span class="dot pulse"></span>
        <span>{{ state.sessions.length }} running</span>
      </div>

      <button
        v-if="state.sessions.length"
        class="icon-btn stop-all-button"
        type="button"
        title="Stop all running sessions"
        aria-label="Stop all running sessions"
        :disabled="Boolean(state.busyKey)"
        @click="stopAllSessions"
      >
        <Icon
          :name="stoppingAll ? 'refresh' : 'stop'"
          :size="13"
          :class="{ spin: stoppingAll }"
        />
      </button>

      <button
        class="icon-btn search-button"
        type="button"
        title="Search games (Ctrl+K)"
        aria-label="Search games"
        aria-keyshortcuts="Control+K"
        @click="openSearch"
      >
        <Icon name="search" :size="15" />
      </button>

      <button
        class="icon-btn"
        type="button"
        title="Sync game list"
        aria-label="Sync game list"
        :disabled="state.refreshing || !state.ready"
        @click="refreshGames(true)"
      >
        <Icon name="refresh" :size="15" :class="{ spin: state.refreshing }" />
      </button>
    </div>
  </header>
</template>

<style scoped>
.running-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 2px 0 4px;
  color: var(--green);
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.running-status .dot {
  width: 5px;
  height: 5px;
}

.stop-all-button {
  color: var(--red);
  background: var(--red-soft);
}

.stop-all-button:hover:not(:disabled) {
  color: var(--red);
  background: rgba(243, 139, 168, 0.2);
}
</style>
