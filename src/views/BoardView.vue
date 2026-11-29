<script setup lang="ts">
import { computed } from 'vue'
import GameArt from '@/components/GameArt.vue'
import GameDetail from '@/components/GameDetail.vue'
import Icon from '@/components/Icon.vue'
import LibraryPanel from '@/components/LibraryPanel.vue'
import { elapsedFor, libraryGameFor, state, stopAllSessions, stopSession } from '@/store'
import { formatDuration } from '@/utils'

const sessions = computed(() =>
  state.sessions.map((session) => ({
    session,
    game: libraryGameFor(session.gameId),
  })),
)
</script>

<template>
  <div class="page board-page">
    <div v-if="!state.discordOnline" class="offline-banner" role="status">
      <Icon name="discord" :size="14" />
      <span>
        <strong>Discord is offline.</strong>
        Start Discord before launching a session so progress can be detected.
      </span>
    </div>

    <div v-if="state.sessions.length" class="session-strip">
      <span class="session-label"><span class="dot pulse"></span> Live</span>

      <div class="session-scroll">
        <article v-for="entry in sessions" :key="entry.session.key" class="session-card">
          <GameArt v-if="entry.game" :game="entry.game" :size="24" :radius="6" />
          <span v-else class="session-fallback"><Icon name="gamepad" :size="12" /></span>

          <div class="session-copy">
            <strong class="truncate" :title="entry.session.executableName">
              {{ entry.game?.name || entry.session.gameName || 'Game session' }}
            </strong>
          </div>

          <span class="session-time mono">{{ formatDuration(elapsedFor(entry.session)) }}</span>

          <button
            class="session-stop icon-btn"
            type="button"
            title="Stop session"
            aria-label="Stop session"
            :disabled="Boolean(state.busyKey)"
            @click="stopSession(entry.session)"
          >
            <Icon
              :name="state.busyKey === entry.session.key ? 'refresh' : 'stop'"
              :size="11"
              :class="{ spin: state.busyKey === entry.session.key }"
            />
          </button>
        </article>
      </div>

      <button
        v-if="sessions.length > 1"
        class="btn btn-ghost btn-sm stop-all"
        type="button"
        :disabled="Boolean(state.busyKey)"
        @click="stopAllSessions"
      >
        Stop all
      </button>
    </div>

    <div class="board-grid">
      <LibraryPanel />
      <section class="detail-panel panel">
        <GameDetail />
      </section>
    </div>
  </div>
</template>

<style scoped>
.board-page {
  display: flex;
  max-width: 1440px;
  flex: 1;
  min-height: 0;
  margin: 0 auto;
  flex-direction: column;
  gap: 10px;
}

.offline-banner {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid rgba(249, 226, 175, 0.22);
  border-radius: var(--radius-md);
  color: var(--text-muted);
  background: var(--yellow-soft);
  font-size: 11.5px;
  line-height: 1.45;
}

.offline-banner svg {
  flex: none;
  color: var(--yellow);
}

.offline-banner strong {
  color: var(--yellow);
  font-weight: 600;
}

.session-strip {
  display: flex;
  flex: none;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--mantle);
}

.session-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding-left: 2px;
  color: var(--green);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.session-scroll {
  display: flex;
  min-width: 0;
  flex: 1;
  gap: 6px;
  overflow-x: auto;
}

.session-card {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 4px 4px 4px 6px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--base);
}

.session-fallback {
  display: grid;
  width: 24px;
  height: 24px;
  flex: none;
  place-items: center;
  border-radius: 6px;
  color: var(--green);
  background: var(--green-soft);
}

.session-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  line-height: 1.25;
}

.session-copy strong {
  max-width: 180px;
  color: var(--text);
  font-size: 11.5px;
  font-weight: 600;
}

.session-time {
  color: var(--green);
  font-size: 11px;
  font-weight: 600;
}

.session-stop {
  width: 22px;
  height: 22px;
}

.session-stop:hover:not(:disabled) {
  color: var(--red);
  background: var(--red-soft);
}

.stop-all {
  flex: none;
}

.board-grid {
  display: grid;
  flex: 1;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 12px;
  min-height: 0;
}

.detail-panel {
  height: 100%;
  min-height: 0;
}

@media (max-width: 1080px) {
  .board-grid {
    grid-template-columns: 260px minmax(0, 1fr);
  }
}
</style>
