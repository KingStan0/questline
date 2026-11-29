<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import GameArt from './GameArt.vue'
import Icon from './Icon.vue'
import {
  SEARCH_RESULT_LIMIT,
  addToLibrary,
  closeSearch,
  flushSearch,
  setPage,
  setQuery,
  state,
} from '@/store'
import type { Game } from '@/types'
import {
  availableExecutables,
  classNames,
  currentPlatform,
  formatNumber,
  normalizePlatform,
} from '@/utils'

const input = ref<HTMLInputElement | null>(null)
const dialog = ref<HTMLElement | null>(null)
const activeIndex = ref(0)
let previousFocus: HTMLElement | null = null

const query = computed({
  get: () => state.query,
  set: (value: string) => {
    activeIndex.value = 0
    setQuery(value)
  },
})

const isOpen = computed(() => state.searchOpen)
const results = computed(() => state.results)
const librarySet = computed(() => new Set(state.library))
const platformLabel = normalizePlatform(currentPlatform())

const resultRows = computed(() =>
  results.value.map((game) => {
    const usable = availableExecutables(game).length
    return {
      game,
      usable,
      platform: usable ? platformLabel : `No ${platformLabel} build`,
    }
  }),
)

const activeGameId = computed(() => resultRows.value[activeIndex.value]?.game.id)

const resultLabel = computed(() => {
  if (!state.query.trim()) return ''
  if (!resultRows.value.length) return 'No matches'
  return `${resultRows.value.length}${resultRows.value.length === SEARCH_RESULT_LIMIT ? '+' : ''} results`
})

function focusInput() {
  void nextTick(() => {
    input.value?.focus()
    input.value?.select()
  })
}

function restoreFocus() {
  const target = previousFocus
  previousFocus = null

  if (target?.isConnected && target.getClientRects().length) {
    target.focus()
    return
  }

  document.querySelector<HTMLElement>('.search-button')?.focus()
}

watch(isOpen, (open) => {
  if (!open) {
    restoreFocus()
    return
  }

  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  activeIndex.value = 0
  focusInput()
})

watch(
  () => state.searchFocusToken,
  () => {
    if (isOpen.value) focusInput()
  },
)

function close() {
  closeSearch()
  input.value?.blur()
}

function handleTab(event: KeyboardEvent) {
  const root = dialog.value
  if (!root) return

  const focusable = Array.from(
    root.querySelectorAll<HTMLElement>(
      'input, button, [href], select, textarea, [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((node) => !node.hasAttribute('disabled') && node.tabIndex >= 0)

  if (!focusable.length) return

  const first = focusable[0]
  const last = focusable[focusable.length - 1]

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    return
  }

  if (event.key === 'Enter') {
    event.preventDefault()
    const wasPending = flushSearch()
    if (!resultRows.value.length) return
    if (wasPending) activeIndex.value = 0
    activeIndex.value = Math.min(activeIndex.value, resultRows.value.length - 1)
    choose(resultRows.value[activeIndex.value]?.game)
    return
  }

  if (!resultRows.value.length) return

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value + 1) % resultRows.value.length
    scrollActiveIntoView()
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value - 1 + resultRows.value.length) % resultRows.value.length
    scrollActiveIntoView()
  }
}

function scrollActiveIntoView() {
  void nextTick(() => {
    const node = dialog.value?.querySelector<HTMLElement>(
      `[data-result-index="${activeIndex.value}"]`,
    )
    node?.scrollIntoView({ block: 'nearest' })
  })
}

function choose(game: Game | undefined) {
  if (!game) return
  addToLibrary(game)
  setPage('board')
  input.value?.blur()
}

watch(results, () => {
  activeIndex.value = 0
})
</script>

<template>
  <Teleport to="body">
    <Transition name="palette">
      <div v-if="isOpen" class="palette-backdrop" @mousedown.self="close">
        <div
          ref="dialog"
          class="search-box palette"
          role="dialog"
          aria-modal="true"
          aria-label="Search Discord games"
          @keydown.tab="handleTab"
        >
          <div class="palette-input">
            <Icon name="search" :size="16" class="search-icon" />
            <input
              ref="input"
              v-model="query"
              type="text"
              role="combobox"
              aria-autocomplete="list"
              :aria-controls="resultRows.length ? 'search-results' : undefined"
              :aria-expanded="resultRows.length > 0"
              :aria-activedescendant="activeGameId ? `search-result-${activeGameId}` : undefined"
              autocomplete="off"
              spellcheck="false"
              placeholder="Search the Discord game catalog..."
              aria-label="Search Discord games"
              @keydown="handleKeydown"
            />
            <button
              v-if="state.query"
              class="search-clear"
              type="button"
              aria-label="Clear search"
              @click="query = ''"
            >
              <Icon name="x" :size="13" />
            </button>
            <kbd>Esc</kbd>
          </div>

          <div class="palette-body">
            <div v-if="resultRows.length" id="search-results" class="search-results" role="listbox">
              <button
                v-for="(row, index) in resultRows"
                :id="`search-result-${row.game.id}`"
                :key="row.game.id"
                type="button"
                role="option"
                tabindex="-1"
                :aria-selected="index === activeIndex"
                :data-result-index="index"
                :class="classNames('search-result', index === activeIndex && 'active')"
                @mouseenter="activeIndex = index"
                @click="choose(row.game)"
              >
                <GameArt :game="row.game" :size="28" :radius="6" />

                <span class="result-copy">
                  <span class="result-title truncate">{{ row.game.name }}</span>
                  <span class="result-meta">
                    {{ row.platform }}
                    <template v-if="row.usable">
                      <span class="meta-dot"></span>
                      {{ row.usable }} executable{{ row.usable === 1 ? '' : 's' }}
                    </template>
                  </span>
                </span>

                <span
                  :class="classNames('result-add', librarySet.has(row.game.id) && 'in-library')"
                >
                  <Icon :name="librarySet.has(row.game.id) ? 'check' : 'plus'" :size="12" />
                  {{ librarySet.has(row.game.id) ? 'Added' : 'Add' }}
                </span>
              </button>
            </div>

            <div v-else-if="!state.query.trim()" class="palette-empty">
              <span class="empty-glyph"><Icon name="search" :size="18" /></span>
              <div>
                <strong>Search {{ formatNumber(state.gameCount) }} games</strong>
                <p>Type a title, alias, or executable name. Press <kbd>Esc</kbd> to close.</p>
              </div>
            </div>

            <div v-else class="palette-empty">
              <span class="empty-glyph"><Icon name="search" :size="18" /></span>
              <div>
                <strong>No matches for “{{ state.query }}”</strong>
                <p>Try a shorter name or check the spelling.</p>
              </div>
            </div>
          </div>

          <div class="palette-foot">
            <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
            <span><kbd>↵</kbd> add to library</span>
            <span class="palette-count">{{ resultLabel }}</span>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.palette-backdrop {
  position: fixed;
  inset: 0;
  z-index: 150;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 11vh 16px 16px;
  background: rgba(17, 17, 27, 0.64);
}

.palette {
  width: min(560px, 100%);
  overflow: hidden;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  background: var(--mantle);
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.5);
}

.palette-input {
  display: flex;
  height: 50px;
  align-items: center;
  gap: 10px;
  padding: 0 14px;
  border-bottom: 1px solid var(--line);
}

.search-icon {
  flex: none;
  color: var(--overlay1);
  transition: color 0.12s ease;
}

.palette-input:focus-within .search-icon {
  color: var(--mauve);
}

.palette-input input {
  min-width: 0;
  flex: 1;
  height: 100%;
  border: 0;
  color: var(--text);
  background: transparent;
  font-size: 13.5px;
  font-weight: 400;
}

.palette-input input::placeholder {
  color: var(--overlay0);
}

.search-clear {
  display: grid;
  width: 24px;
  height: 24px;
  flex: none;
  place-items: center;
  border-radius: 4px;
  color: var(--overlay1);
}

.search-clear:hover {
  color: var(--text);
  background: var(--surface0);
}

.search-results {
  max-height: 360px;
  overflow-y: auto;
  padding: 6px;
}

.search-result {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border-radius: var(--radius-sm);
  text-align: left;
  transition: background 0.1s ease;
}

.search-result.active {
  background: var(--surface0);
}

.result-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 1px;
}

.result-title {
  color: var(--text);
  font-size: 12.5px;
  font-weight: 500;
}

.result-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--overlay1);
  font-size: 10.5px;
}

.meta-dot {
  width: 2px;
  height: 2px;
  border-radius: 999px;
  background: var(--overlay0);
}

.result-add {
  display: inline-flex;
  height: 24px;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  border-radius: 4px;
  color: var(--mauve);
  background: var(--accent-soft);
  font-size: 10.5px;
  font-weight: 600;
}

.result-add.in-library {
  color: var(--overlay1);
  background: var(--surface1);
}

.search-result:hover .result-add:not(.in-library) {
  color: var(--crust);
  background: var(--mauve);
}

.palette-empty {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 22px 18px;
}

.empty-glyph {
  display: grid;
  width: 34px;
  height: 34px;
  flex: none;
  place-items: center;
  border-radius: var(--radius-sm);
  color: var(--overlay1);
  background: var(--surface0);
}

.palette-empty strong {
  display: block;
  color: var(--text-soft);
  font-size: 12.5px;
  font-weight: 600;
}

.palette-empty p {
  margin-top: 3px;
  color: var(--overlay1);
  font-size: 11.5px;
  line-height: 1.5;
}

.palette-empty kbd {
  height: 16px;
  min-width: 16px;
  font-size: 9.5px;
}

.palette-foot {
  display: flex;
  align-items: center;
  gap: 14px;
  height: 34px;
  padding: 0 14px;
  border-top: 1px solid var(--line);
  color: var(--overlay1);
  font-size: 10.5px;
}

.palette-foot span {
  display: flex;
  align-items: center;
  gap: 3px;
}

.palette-foot kbd {
  min-width: 17px;
  height: 17px;
  font-size: 9.5px;
}

.palette-count {
  margin-left: auto;
}

.palette-enter-active,
.palette-leave-active {
  transition: opacity 0.12s ease;
}

.palette-enter-active .palette,
.palette-leave-active .palette {
  transition: transform 0.12s var(--ease);
}

.palette-enter-from,
.palette-leave-to {
  opacity: 0;
}

.palette-enter-from .palette,
.palette-leave-to .palette {
  transform: translateY(-4px) scale(0.99);
}
</style>
