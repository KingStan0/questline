<script setup lang="ts">
import { computed, ref } from 'vue'
import Icon from '@/components/Icon.vue'
import { clearLogs, state } from '@/store'
import type { LogType } from '@/types'
import { classNames, formatDateTime, formatRelativeTime } from '@/utils'

type Filter = 'all' | LogType

const filters: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'success', label: 'Success' },
  { id: 'info', label: 'Info' },
  { id: 'warning', label: 'Warnings' },
  { id: 'error', label: 'Errors' },
]

const activeFilter = ref<Filter>('all')
const relativeNow = computed(() => Math.floor(state.now / 30_000) * 30_000)

const counts = computed(() => {
  const result: Record<Filter, number> = {
    all: state.logs.length,
    success: 0,
    info: 0,
    warning: 0,
    error: 0,
  }
  for (const log of state.logs) result[log.type] += 1
  return result
})

const logs = computed(() =>
  activeFilter.value === 'all'
    ? state.logs
    : state.logs.filter((entry) => entry.type === activeFilter.value),
)

function logIcon(type: LogType) {
  if (type === 'success') return 'check'
  if (type === 'warning' || type === 'error') return 'alert'
  return 'info'
}
</script>

<template>
  <div class="page activity-page">
    <div class="activity-toolbar">
      <div class="filter-row">
        <button
          v-for="filter in filters"
          :key="filter.id"
          :class="classNames('filter-chip', activeFilter === filter.id && 'active')"
          type="button"
          :aria-pressed="activeFilter === filter.id"
          @click="activeFilter = filter.id"
        >
          {{ filter.label }}
          <span class="filter-count">{{ counts[filter.id] }}</span>
        </button>
      </div>

      <button
        class="btn btn-ghost btn-sm"
        type="button"
        :disabled="!state.logs.length"
        @click="clearLogs"
      >
        <Icon name="trash" :size="13" />
        Clear log
      </button>
    </div>

    <section class="panel log-panel">
      <div v-if="logs.length" class="log-list scroll-area">
        <article v-for="log in logs" :key="log.id" class="log-row">
          <span :class="classNames('log-icon', log.type)">
            <Icon :name="logIcon(log.type)" :size="13" />
          </span>

          <div class="log-copy">
            <p>{{ log.message }}</p>
          </div>

          <span class="log-time" :title="formatDateTime(log.timestamp)">
            {{ formatRelativeTime(log.timestamp, relativeNow) }}
          </span>
        </article>
      </div>

      <div v-else class="log-empty">
        <span class="empty-icon"><Icon name="activity" :size="18" /></span>
        <strong>{{ state.logs.length ? 'Nothing in this filter' : 'No activity yet' }}</strong>
        <p>
          {{
            state.logs.length
              ? 'Try another filter to see the rest of your history.'
              : 'Launch a game or sync the catalog and events will show up here.'
          }}
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.activity-page {
  display: flex;
  max-width: 1200px;
  flex: 1;
  min-height: 0;
  margin: 0 auto;
  flex-direction: column;
  gap: 10px;
}

.activity-toolbar {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.filter-row {
  display: flex;
  gap: 1px;
  padding: 2px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--mantle);
}

.filter-chip {
  display: inline-flex;
  height: 26px;
  align-items: center;
  gap: 5px;
  padding: 0 9px;
  border-radius: 4px;
  color: var(--text-muted);
  font-size: 11.5px;
  font-weight: 500;
  transition:
    background 0.12s ease,
    color 0.12s ease;
}

.filter-chip:hover {
  color: var(--text-soft);
  background: rgba(49, 50, 68, 0.55);
}

.filter-chip.active {
  color: var(--text);
  background: var(--surface0);
}

.filter-count {
  color: var(--overlay1);
  font-family: var(--font-mono);
  font-size: 10px;
}

.filter-chip.active .filter-count {
  color: var(--overlay2);
}

.log-panel {
  display: flex;
  flex: 1;
  min-height: 0;
  flex-direction: column;
}

.log-list {
  flex: 1;
  min-height: 0;
}

.log-row {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: start;
  padding: 9px 14px;
  border-bottom: 1px solid var(--line);
}

.log-row:last-child {
  border-bottom: 0;
}

.log-icon {
  display: grid;
  width: 20px;
  height: 20px;
  place-items: center;
  color: var(--blue);
}

.log-icon.success {
  color: var(--green);
}

.log-icon.warning {
  color: var(--yellow);
}

.log-icon.error {
  color: var(--red);
}

.log-copy p {
  color: var(--text-soft);
  font-size: 12px;
  line-height: 1.5;
  word-break: break-word;
}

.log-time {
  padding-top: 2px;
  color: var(--overlay1);
  font-family: var(--font-mono);
  font-size: 10.5px;
  white-space: nowrap;
}

.log-empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 28px;
  text-align: center;
}

.empty-icon {
  display: grid;
  width: 38px;
  height: 38px;
  margin-bottom: 12px;
  place-items: center;
  border-radius: var(--radius-md);
  color: var(--overlay1);
  background: var(--surface0);
}

.log-empty strong {
  color: var(--text-soft);
  font-size: 12.5px;
  font-weight: 600;
}

.log-empty p {
  max-width: 300px;
  margin-top: 4px;
  color: var(--overlay1);
  font-size: 11.5px;
  line-height: 1.5;
}
</style>
