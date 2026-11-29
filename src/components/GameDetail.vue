<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import GameArt from './GameArt.vue'
import Icon from './Icon.vue'
import {
  connectRpc,
  disconnectRpc,
  elapsedFor,
  executableStatus,
  gameInstalled,
  gameIsRunning,
  gameSession,
  pushToast,
  selectedGame,
  startGame,
  state,
  stopGame,
} from '@/store'
import type { GameExecutable } from '@/types'
import {
  availableExecutables,
  canonicalExecutableName,
  classNames,
  currentPlatform,
  formatDuration,
  normalizePlatform,
  preferredExecutable,
  sessionKeyFor,
  splitExecutable,
} from '@/utils'

const game = selectedGame
const wantsRpc = ref(false)
const advancedOpen = ref(false)

const usableExecutables = computed(() => (game.value ? availableExecutables(game.value) : []))
const platform = currentPlatform()
const preferred = computed(() => (game.value ? preferredExecutable(game.value) : null))
const platformName = normalizePlatform(platform)

const runningSession = computed(() => (game.value ? gameSession(game.value.id) : null))
const runningExecutableKey = computed(() =>
  runningSession.value ? canonicalExecutableName(runningSession.value.executableName) : null,
)

const executableRows = computed(() => {
  const current = game.value
  if (!current) return []
  return usableExecutables.value.map((executable) => {
    const status = executableStatus(current.id, executable)
    const busy = state.busyKey === sessionKeyFor(current.id, executable.name)
    const running =
      Boolean(status?.running) ||
      runningExecutableKey.value === canonicalExecutableName(executable.name)
    const installedExe = Boolean(status?.installed)
    const { folders, filename } = splitExecutable(executable.name)
    return {
      executable,
      folders,
      filename,
      running,
      busy,
      stateClass: running ? 'running' : installedExe ? 'installed' : 'missing',
      stateLabel: running ? 'Running' : installedExe ? 'Ready' : 'Not created',
      actionClass: running ? 'stop' : 'play',
      actionIcon: busy ? 'refresh' : running ? 'stop' : 'play',
      actionLabel: busy ? 'Working' : running ? 'Stop' : 'Play',
    }
  })
})

const runningExecutable = computed(
  () => executableRows.value.find((row) => row.running)?.executable || null,
)

const activeExecutable = computed(() => {
  if (!game.value) return null
  if (runningSession.value) {
    const match = usableExecutables.value.find(
      (executable) =>
        canonicalExecutableName(executable.name) ===
        canonicalExecutableName(runningSession.value!.executableName),
    )
    if (match) return match
  }
  return runningExecutable.value
})

const isRunning = computed(() => (game.value ? gameIsRunning(game.value.id) : false))
const installed = computed(() => (game.value ? gameInstalled(game.value.id) : false))

const primaryBusy = computed(() => {
  if (!game.value) return false
  const target = isRunning.value ? activeExecutable.value : preferred.value
  if (!target) return false
  return state.busyKey === sessionKeyFor(game.value.id, target.name)
})

const anyBusy = computed(() => Boolean(state.busyKey))

const rpcForThisGame = computed(
  () => state.rpc.connected && state.rpc.appId === game.value?.id,
)

const rpcElsewhere = computed(
  () => state.rpc.connected && state.rpc.appId !== game.value?.id,
)

const primaryLabel = computed(() => {
  if (primaryBusy.value) return isRunning.value ? 'Stopping...' : 'Launching...'
  if (anyBusy.value) return 'Working...'
  if (isRunning.value) return 'Stop session'
  return 'Play'
})

const questHint = computed(() => {
  if (isRunning.value) {
    const elapsed = runningSession.value ? formatDuration(elapsedFor(runningSession.value)) : null
    return elapsed
      ? `Session live for ${elapsed}. Keep Discord open until the quest is credited.`
      : 'Session is live. Keep Discord open until the quest is credited.'
  }
  if (installed.value) return 'Files are ready. Launch when Discord is open.'
  return 'Questline creates a small runner named after this game executable.'
})

async function togglePrimary() {
  if (!game.value) return
  if (isRunning.value) {
    await stopGame(game.value, activeExecutable.value || preferred.value || undefined)
  } else {
    await startGame(game.value, preferred.value || undefined)
  }
}

async function toggleExecutable(executable: GameExecutable) {
  if (!game.value) return
  const status = executableStatus(game.value.id, executable)
  if (status?.running) {
    await stopGame(game.value, executable)
  } else {
    await startGame(game.value, executable)
  }
}

async function copyId() {
  if (!game.value) return
  try {
    await navigator.clipboard.writeText(game.value.id)
    pushToast('info', 'App ID copied', game.value.id)
  } catch {
    pushToast('error', 'Could not copy', 'Clipboard access is unavailable.')
  }
}

async function confirmRpc() {
  if (!game.value) return
  wantsRpc.value = false
  await connectRpc(game.value)
}

async function toggleRpc() {
  if (!game.value) return
  if (rpcForThisGame.value) {
    await disconnectRpc()
  } else {
    wantsRpc.value = true
  }
}

function toggleAdvanced() {
  advancedOpen.value = !advancedOpen.value
  if (!advancedOpen.value) wantsRpc.value = false
}

watch(game, () => {
  wantsRpc.value = false
  advancedOpen.value = false
})
</script>

<template>
  <div class="detail">
    <template v-if="!game">
      <div class="detail-empty">
        <span class="empty-icon"><Icon name="gamepad" :size="20" /></span>
        <strong>No game selected</strong>
        <p>Select a game from your library to prepare a session.</p>
      </div>
    </template>

    <template v-else>
      <div class="detail-scroll scroll-area">
        <header class="game-head">
          <GameArt :game="game" :size="52" :radius="10" />

          <div class="game-head-copy">
            <h2>{{ game.name }}</h2>
            <button
              class="id-button"
              type="button"
              title="Copy app ID"
              aria-label="Copy app ID"
              @click="copyId"
            >
              <span class="mono">{{ game.id }}</span>
              <Icon name="copy" :size="11" />
            </button>
          </div>

          <span :class="classNames('state-pill', isRunning ? 'live' : installed ? 'ready' : 'idle')">
            <span :class="classNames('dot', isRunning && 'pulse')"></span>
            {{ isRunning ? 'Live' : installed ? 'Ready' : 'Not set up' }}
          </span>
        </header>

        <p class="detail-hint">{{ questHint }}</p>

        <div class="primary-actions">
          <button
            :class="classNames('btn btn-lg flex-1', isRunning ? 'btn-outline-danger' : 'btn-primary')"
            type="button"
            :disabled="anyBusy || (!preferred && !isRunning)"
            @click="togglePrimary"
          >
            <Icon
              :name="anyBusy ? 'refresh' : isRunning ? 'stop' : 'play'"
              :size="15"
              :class="{ spin: anyBusy }"
            />
            {{ primaryLabel }}
          </button>

        </div>

        <section class="detail-section">
          <div class="section-head">
            <span>Executables</span>
            <span class="section-note">{{ platformName }} · {{ executableRows.length }}</span>
          </div>

          <div class="executable-list scroll-area">
            <div
              v-for="row in executableRows"
              :key="row.executable.name"
              class="executable-row"
              :class="{ 'is-running': row.running }"
            >
              <div class="exe-copy">
                <div class="exe-path" :title="row.executable.name">
                  <template v-for="(folder, index) in row.folders" :key="`${folder}-${index}`">
                    <span class="path-folder">{{ folder }}</span>
                    <span class="path-sep">›</span>
                  </template>
                  <span class="path-file">{{ row.filename }}</span>
                </div>
                <span :class="classNames('exe-state', row.stateClass)">
                  <span class="status-dot"></span>
                  {{ row.stateLabel }}
                </span>
              </div>

              <button
                :class="classNames('exe-action', row.actionClass)"
                type="button"
                :disabled="anyBusy || (isRunning && !row.running)"
                :title="
                  isRunning && !row.running
                    ? 'Stop the current session before launching another executable.'
                    : undefined
                "
                @click="toggleExecutable(row.executable)"
              >
                <Icon :name="row.actionIcon" :size="11" :class="{ spin: row.busy }" />
                {{ row.actionLabel }}
              </button>
            </div>

            <div v-if="!executableRows.length" class="no-executables">
              <Icon name="alert" :size="14" />
              Discord has not registered a launchable executable for this game on
              {{ platformName }}.
            </div>
          </div>
        </section>

        <section class="detail-section">
          <div class="section-head">
            <span>Advanced</span>
            <div class="section-head-actions">
              <span class="advanced-label">Rich Presence</span>
              <span class="experimental-tag">Experimental</span>
              <button
                class="section-toggle"
                type="button"
                aria-controls="advanced-rpc"
                :aria-expanded="advancedOpen"
                :aria-label="advancedOpen ? 'Hide Rich Presence settings' : 'Show Rich Presence settings'"
                @click="toggleAdvanced"
              >
                {{ advancedOpen ? 'Hide' : 'Show' }}
              </button>
            </div>
          </div>

          <div v-if="advancedOpen" id="advanced-rpc" class="advanced-body">
            <div v-if="wantsRpc" class="rpc-warning">
              <Icon name="alert" :size="15" />
              <div>
                <strong>Use at your own risk</strong>
                <p>
                  Rich Presence uses Discord's local RPC socket. It does not count toward quests and
                  may look suspicious. The runner above is the recommended path.
                </p>
                <div class="rpc-warning-actions">
                  <button class="btn btn-sm btn-secondary" type="button" @click="wantsRpc = false">
                    Cancel
                  </button>
                  <button
                    class="btn btn-sm btn-danger"
                    type="button"
                    :disabled="state.rpcBusy"
                    @click="confirmRpc"
                  >
                    {{ state.rpcBusy ? 'Connecting...' : 'Connect anyway' }}
                  </button>
                </div>
              </div>
            </div>

            <div v-else class="rpc-row">
              <span class="rpc-icon" :class="{ connected: rpcForThisGame }">
                <Icon name="discord" :size="15" />
              </span>
              <div class="rpc-copy">
                <strong>
                  {{
                    rpcForThisGame
                      ? 'Connected to Discord'
                      : rpcElsewhere
                        ? 'Connected to another game'
                        : 'Test Rich Presence'
                  }}
                </strong>
                <span>
                  {{
                    rpcForThisGame
                      ? 'Discord is showing this game activity.'
                      : 'Optional. Does not count toward quest progress.'
                  }}
                </span>
              </div>
              <button
                class="btn btn-sm"
                :class="rpcForThisGame ? 'btn-success' : 'btn-secondary'"
                type="button"
                :disabled="state.rpcBusy || rpcElsewhere"
                @click="toggleRpc"
              >
                {{ state.rpcBusy ? 'Working...' : rpcForThisGame ? 'Disconnect' : 'Test' }}
              </button>
            </div>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.detail {
  height: 100%;
  min-height: 0;
}

.detail-scroll {
  height: 100%;
  padding: 18px 20px 20px;
}

.detail-empty {
  display: flex;
  height: 100%;
  min-height: 320px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px;
  text-align: center;
}

.empty-icon {
  display: grid;
  width: 42px;
  height: 42px;
  margin-bottom: 12px;
  place-items: center;
  border-radius: var(--radius-md);
  color: var(--overlay1);
  background: var(--surface0);
}

.detail-empty strong {
  color: var(--text-soft);
  font-size: 12.5px;
  font-weight: 600;
}

.detail-empty p {
  max-width: 240px;
  margin-top: 4px;
  color: var(--overlay1);
  font-size: 11.5px;
}

.game-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.game-head-copy {
  min-width: 0;
  flex: 1;
  padding-top: 1px;
}

.game-head h2 {
  overflow: hidden;
  color: var(--text);
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.02em;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.id-button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 2px;
  color: var(--overlay1);
  font-size: 11px;
}

.id-button:hover {
  color: var(--text-muted);
}

.state-pill {
  display: inline-flex;
  height: 22px;
  flex: none;
  align-items: center;
  gap: 5px;
  padding: 0 8px;
  border-radius: 999px;
  color: var(--overlay1);
  background: var(--surface0);
  font-size: 11px;
  font-weight: 600;
}

.state-pill .dot {
  width: 5px;
  height: 5px;
  background: var(--overlay1);
}

.state-pill.live {
  color: var(--green);
  background: var(--green-soft);
}

.state-pill.live .dot {
  background: var(--green);
}

.state-pill.ready {
  color: var(--mauve);
  background: var(--accent-soft);
}

.state-pill.ready .dot {
  background: var(--mauve);
}

.detail-hint {
  margin-top: 10px;
  color: var(--overlay1);
  font-size: 11.5px;
  line-height: 1.5;
}

.primary-actions {
  display: flex;
  gap: 8px;
  margin-top: 14px;
}

.flex-1 {
  flex: 1;
}

.detail-section {
  margin-top: 22px;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--line);
  color: var(--overlay1);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.section-note {
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 500;
  letter-spacing: 0;
}

.section-head-actions {
  display: flex;
  align-items: center;
  gap: 7px;
}

.advanced-label {
  color: var(--overlay1);
  font-size: 10.5px;
  font-weight: 500;
  letter-spacing: 0;
  text-transform: none;
}

.section-toggle {
  color: var(--mauve);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0;
  text-transform: none;
}

.section-toggle:hover {
  color: var(--lavender);
}

.advanced-body {
  padding-top: 2px;
}

.executable-list {
  max-height: 210px;
}

.executable-row {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--line);
  border-left: 2px solid transparent;
}

.executable-row:last-child {
  border-bottom: 0;
}

.executable-row.is-running {
  background: rgba(166, 227, 161, 0.05);
  border-left-color: var(--green);
}

.exe-copy {
  min-width: 0;
  flex: 1;
}

.exe-path {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow: hidden;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 11.5px;
  white-space: nowrap;
}

.path-folder {
  overflow: hidden;
  max-width: 110px;
  color: var(--overlay1);
  text-overflow: ellipsis;
}

.path-sep {
  color: var(--overlay0);
  opacity: 0.6;
}

.path-file {
  overflow: hidden;
  color: var(--text-soft);
  text-overflow: ellipsis;
}

.exe-state {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
  color: var(--overlay1);
  font-size: 10.5px;
}

.exe-state .status-dot {
  width: 4px;
  height: 4px;
}

.exe-state.running {
  color: var(--green);
}

.exe-state.running .status-dot {
  background: var(--green);
}

.exe-state.installed {
  color: var(--mauve);
}

.exe-state.installed .status-dot {
  background: var(--mauve);
}

.exe-action {
  display: inline-flex;
  height: 24px;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  border-radius: 4px;
  color: var(--text-muted);
  background: var(--surface0);
  font-size: 10.5px;
  font-weight: 600;
  transition:
    background 0.12s ease,
    color 0.12s ease;
}

.exe-action:hover:not(:disabled) {
  color: var(--text);
  background: var(--surface1);
}

.exe-action.play:hover:not(:disabled) {
  color: var(--mauve);
  background: var(--accent-soft);
}

.exe-action.stop {
  color: var(--red);
  background: var(--red-soft);
}

.exe-action:disabled {
  cursor: wait;
  opacity: 0.5;
}

.no-executables {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 12px 2px;
  color: var(--yellow);
  font-size: 11.5px;
  line-height: 1.5;
}

.experimental-tag {
  padding: 1px 5px;
  border-radius: 3px;
  color: var(--yellow);
  background: var(--yellow-soft);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: none;
}

.rpc-row {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 2px;
}

.rpc-icon {
  display: grid;
  width: 28px;
  height: 28px;
  flex: none;
  place-items: center;
  border-radius: var(--radius-sm);
  color: var(--overlay1);
  background: var(--surface0);
}

.rpc-icon.connected {
  color: var(--mauve);
  background: var(--accent-soft);
}

.rpc-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 1px;
}

.rpc-copy strong {
  color: var(--text-soft);
  font-size: 11.5px;
  font-weight: 600;
}

.rpc-copy span {
  color: var(--overlay1);
  font-size: 10.5px;
}

.rpc-warning {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px;
  margin-top: 8px;
  border-radius: var(--radius-sm);
  color: var(--yellow);
  background: var(--yellow-soft);
}

.rpc-warning strong {
  display: block;
  margin-bottom: 2px;
  font-size: 11.5px;
  font-weight: 600;
}

.rpc-warning p {
  color: var(--text-muted);
  font-size: 10.5px;
  line-height: 1.5;
}

.rpc-warning-actions {
  display: flex;
  gap: 6px;
  margin-top: 8px;
}
</style>
