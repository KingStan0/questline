<script setup lang="ts">
import { computed, ref } from 'vue'
import GameArt from './GameArt.vue'
import Icon from './Icon.vue'
import {
  gameIsRunning,
  libraryGames,
  openSearch,
  removeFromLibrary,
  selectGame,
  state,
} from '@/store'
import { classNames } from '@/utils'

const games = libraryGames
const filter = ref('')

const visibleGames = computed(() => {
  const query = filter.value.trim().toLowerCase()
  if (!query) return games.value

  return games.value.filter(
    (game) =>
      game.name.toLowerCase().includes(query) ||
      game.id.includes(query) ||
      game.aliases.some((alias) => alias.toLowerCase().includes(query)),
  )
})

const rows = computed(() =>
  visibleGames.value.map((game) => {
    const running = gameIsRunning(game.id)
    const inspect = state.inspect[game.id]
    const ready = Boolean(inspect && Object.values(inspect).some((entry) => entry.installed))

    return {
      game,
      running,
      ready,
      status: running ? 'Live' : ready ? 'Ready' : 'Not set up',
    }
  }),
)
</script>

<template>
  <section class="panel library-panel">
    <header class="library-head">
      <div class="library-title">
        <span>Library</span>
        <span class="count">
          {{ filter ? `${visibleGames.length}/${games.length}` : games.length }}
        </span>
        <Icon v-if="state.inspecting" name="refresh" :size="11" class="spin inspecting" />
      </div>
    </header>

    <div v-if="games.length && (games.length > 4 || filter)" class="library-filter">
      <Icon name="search" :size="12" />
      <input
        v-model="filter"
        type="text"
        placeholder="Filter library"
        aria-label="Filter library"
        spellcheck="false"
        @keydown.esc="filter = ''"
      />
      <button
        v-if="filter"
        class="filter-clear"
        type="button"
        title="Clear filter"
        aria-label="Clear filter"
        @click="filter = ''"
      >
        <Icon name="x" :size="11" />
      </button>
    </div>

    <div v-if="games.length" class="library-list scroll-area">
      <div
        v-for="row in rows"
        :key="row.game.id"
        :class="classNames('game-row', state.selectedId === row.game.id && 'selected')"
        @click="selectGame(row.game.id)"
      >
        <button
          class="game-select"
          type="button"
          :aria-current="state.selectedId === row.game.id ? 'true' : undefined"
        >
          <GameArt :game="row.game" :size="34" :radius="7" />

          <span class="row-name truncate">{{ row.game.name }}</span>

          <span
            :class="classNames('row-state', row.running ? 'live' : row.ready ? 'ready' : '')"
          >
            <span v-if="row.running" class="dot pulse"></span>
            {{ row.status }}
          </span>
        </button>

        <button
          class="remove-button"
          type="button"
          title="Remove from library"
          aria-label="Remove from library"
          @click.stop="removeFromLibrary(row.game)"
        >
          <Icon name="x" :size="12" />
        </button>
      </div>

      <div v-if="!visibleGames.length" class="library-no-matches">
        <Icon name="search" :size="16" />
        <span>No games match “{{ filter }}”.</span>
        <button class="btn btn-ghost btn-sm" type="button" @click="filter = ''">
          Clear filter
        </button>
      </div>
    </div>

    <div v-else class="library-empty">
      <span class="empty-icon"><Icon name="gamepad" :size="19" /></span>
      <strong>No games yet</strong>
      <p>Add a title from Discord's detectable catalog to start a session.</p>
      <button class="btn btn-secondary btn-sm" type="button" @click="openSearch">
        <Icon name="search" :size="13" />
        Browse catalog
      </button>
    </div>
  </section>
</template>

<style scoped>
.library-panel {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
}

.library-head {
  display: flex;
  height: 42px;
  flex: none;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  border-bottom: 1px solid var(--line);
}

.library-title {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-soft);
  font-size: 12px;
  font-weight: 600;
}

.count {
  color: var(--overlay1);
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 500;
}

.inspecting {
  color: var(--overlay1);
}

.library-filter {
  display: flex;
  height: 34px;
  flex: none;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  margin: 6px 6px 0;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--mantle);
  transition: border-color 0.12s ease;
}

.library-filter:focus-within {
  border-color: var(--mauve);
}

.library-filter > svg {
  flex: none;
  color: var(--overlay1);
}

.library-filter input {
  min-width: 0;
  height: 100%;
  flex: 1;
  border: 0;
  color: var(--text);
  background: transparent;
  font-size: 12px;
}

.library-filter input::placeholder {
  color: var(--overlay1);
}

.filter-clear {
  display: grid;
  width: 20px;
  height: 20px;
  flex: none;
  place-items: center;
  border-radius: 4px;
  color: var(--overlay1);
}

.filter-clear:hover {
  color: var(--text);
  background: var(--surface0);
}

.library-list {
  flex: 1;
  min-height: 0;
  padding: 6px;
}

.game-row {
  display: flex;
  align-items: center;
  padding: 0 4px 0 0;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition:
    background 0.12s ease,
    border-color 0.12s ease;
}

.game-row + .game-row {
  margin-top: 1px;
}

.game-row:hover,
.game-row:focus-within {
  background: rgba(49, 50, 68, 0.55);
}

.game-row.selected {
  border-color: var(--line);
  background: var(--surface0);
}

.game-select {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 9px;
  padding: 6px 4px 6px 8px;
  text-align: left;
}

.game-select:focus-visible {
  border-radius: var(--radius-sm);
  outline: 2px solid var(--mauve);
  outline-offset: -1px;
}

.row-name {
  min-width: 0;
  flex: 1;
  color: var(--text);
  font-size: 12.5px;
  font-weight: 500;
}

.row-state {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  color: var(--overlay1);
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 500;
}

.row-state.ready {
  color: var(--overlay2);
}

.row-state.live {
  color: var(--green);
}

.row-state .dot {
  width: 4px;
  height: 4px;
}

.remove-button {
  display: grid;
  width: 20px;
  height: 20px;
  flex: none;
  place-items: center;
  border-radius: 4px;
  color: var(--overlay1);
  opacity: 0;
  transition:
    opacity 0.12s ease,
    background 0.12s ease,
    color 0.12s ease;
}

.game-row:hover .remove-button,
.game-row:focus-within .remove-button,
.remove-button:focus-visible {
  opacity: 1;
}

.remove-button:hover {
  color: var(--red);
  background: var(--red-soft);
}

.library-no-matches {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 30px 20px;
  color: var(--overlay1);
  font-size: 11.5px;
  text-align: center;
}

.library-no-matches svg {
  color: var(--overlay1);
}

.library-empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 28px 24px;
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

.library-empty strong {
  color: var(--text-soft);
  font-size: 12.5px;
  font-weight: 600;
}

.library-empty p {
  max-width: 210px;
  margin-top: 4px;
  color: var(--overlay1);
  font-size: 11.5px;
  line-height: 1.5;
}

.library-empty .btn {
  margin-top: 14px;
}
</style>
