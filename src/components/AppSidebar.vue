<script setup lang="ts">
import { computed } from 'vue'
import Icon from './Icon.vue'
import logoUrl from '@/assets/logo.svg'
import { runningCount, setPage, state } from '@/store'
import { classNames } from '@/utils'

const navigation = [
  { id: 'board', label: 'Library', icon: 'grid' },
  { id: 'activity', label: 'Activity', icon: 'activity' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
] as const

const version = computed(() => state.appInfo?.version || '1.0.0')
</script>

<template>
  <aside class="sidebar">
    <div class="brand">
      <img class="brand-mark" :src="logoUrl" alt="" />
      <strong>Questline</strong>
    </div>

    <nav class="nav">
      <button
        v-for="item in navigation"
        :key="item.id"
        :class="classNames('nav-item', state.page === item.id && 'active')"
        type="button"
        :aria-current="state.page === item.id ? 'page' : undefined"
        @click="setPage(item.id)"
      >
        <Icon :name="item.icon" :size="16" />
        <span>{{ item.label }}</span>
        <span v-if="item.id === 'board' && runningCount" class="nav-badge">
          {{ runningCount }}
        </span>
      </button>
    </nav>

    <div class="sidebar-foot">
      <div class="discord-row">
        <span :class="classNames('status-dot', state.discordOnline ? 'online' : 'offline')"></span>
        <span>{{ state.discordOnline ? 'Discord connected' : 'Discord offline' }}</span>
      </div>
      <span class="version">v{{ version }}</span>
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  display: flex;
  width: 208px;
  flex: none;
  flex-direction: column;
  min-height: 0;
  padding: 14px 10px 12px;
  border-right: 1px solid var(--line);
  background: var(--bg-sidebar);
}

.brand {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 2px 8px 18px;
}

.brand-mark {
  width: 24px;
  height: 24px;
  flex: none;
  border-radius: 6px;
}

.brand strong {
  color: var(--text);
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  height: 34px;
  padding: 0 8px;
  border-radius: var(--radius-sm);
  color: var(--text-muted);
  font-size: 12.5px;
  font-weight: 500;
  text-align: left;
  transition:
    background 0.12s ease,
    color 0.12s ease;
}

.nav-item svg {
  color: var(--overlay1);
  transition: color 0.12s ease;
}

.nav-item:hover {
  color: var(--text-soft);
  background: rgba(49, 50, 68, 0.55);
}

.nav-item.active {
  color: var(--text);
  background: var(--surface0);
}

.nav-item.active svg {
  color: var(--mauve);
}

.nav-badge {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  margin-left: auto;
  border-radius: 999px;
  color: var(--green);
  background: var(--green-soft);
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
}

.sidebar-foot {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 12px 8px 2px;
  margin-top: auto;
  border-top: 1px solid var(--line);
}

.discord-row {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--text-muted);
  font-size: 11.5px;
}

.version {
  color: var(--overlay1);
  font-size: 11px;
}
</style>
