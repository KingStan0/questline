<script setup lang="ts">
import { computed } from 'vue'
import Icon from '@/components/Icon.vue'
import logoUrl from '@/assets/logo.svg'
import {
  chooseGamesFolder,
  openGamesFolder,
  pushToast,
  refreshGames,
  runningCount,
  state,
  stopAllSessions,
  updateSetting,
} from '@/store'
import {
  formatDateTime,
  formatNumber,
  formatRelativeTime,
  normalizePlatform,
} from '@/utils'

const sourceLabel = computed(() => state.source || 'Bundled snapshot')
const relativeNow = computed(() => Math.floor(state.now / 60_000) * 60_000)

const updatedLabel = computed(() =>
  state.updatedAt ? formatRelativeTime(state.updatedAt, relativeNow.value) : 'Bundled with the app',
)

const updatedExact = computed(() =>
  state.updatedAt ? formatDateTime(state.updatedAt) : 'Unknown',
)

const platformLabel = computed(() =>
  normalizePlatform(state.appInfo?.platform || 'win32'),
)

async function toggleStopOnQuit() {
  await updateSetting('stopGamesOnQuit', !state.settings.stopGamesOnQuit)
}

async function toggleAutoRefresh() {
  await updateSetting('autoRefresh', !state.settings.autoRefresh)
}

async function copyPath(path: string | undefined, label: string) {
  if (!path) return
  try {
    await navigator.clipboard.writeText(path)
    pushToast('info', `${label} copied`, path)
  } catch {
    pushToast('error', 'Could not copy', 'Clipboard access is unavailable.')
  }
}

async function openDataFolder() {
  const target = state.appInfo?.userData
  if (!target) return
  try {
    await window.questline.openPath(target)
  } catch (error) {
    pushToast(
      'error',
      'Could not open folder',
      error instanceof Error ? error.message : 'Unknown error',
    )
  }
}

async function revealRunner() {
  const target = state.appInfo?.runnerPath
  if (!target) return
  try {
    await window.questline.revealPath(target)
  } catch (error) {
    pushToast(
      'error',
      'Could not reveal runner',
      error instanceof Error ? error.message : 'Unknown error',
    )
  }
}

</script>

<template>
  <div class="page settings-page">
    <div class="settings-column">
      <section class="settings-section">
        <header class="section-head">
          <h2>Storage</h2>
          <p>Where Questline creates the lightweight game runners.</p>
        </header>

        <div class="setting-block">
          <span class="setting-label">Games folder</span>
          <div class="path-row">
            <span class="mono-path" :title="state.settings.gamesDirectory">
              {{ state.settings.gamesDirectory }}
            </span>
            <button
              class="icon-btn"
              type="button"
              title="Copy path"
              aria-label="Copy games folder path"
              :disabled="!state.settings.gamesDirectory"
              @click="copyPath(state.settings.gamesDirectory, 'Games folder')"
            >
              <Icon name="copy" :size="13" />
            </button>
          </div>
          <div class="inline-actions">
            <button class="btn btn-secondary btn-sm" type="button" @click="chooseGamesFolder">
              <Icon name="folder" :size="12" />
              Change folder
            </button>
            <button
              class="btn btn-ghost btn-sm"
              type="button"
              :disabled="!state.settings.gamesDirectory"
              @click="openGamesFolder"
            >
              <Icon name="external" :size="12" />
              Open
            </button>
          </div>
        </div>

        <div class="setting-row">
          <div class="row-copy">
            <strong>Stop games when Questline quits</strong>
            <span>End every active runner before the window closes.</span>
          </div>
          <button
            :class="['switch', { on: state.settings.stopGamesOnQuit }]"
            type="button"
            role="switch"
            aria-label="Stop games when Questline quits"
            :aria-checked="state.settings.stopGamesOnQuit"
            @click="toggleStopOnQuit"
          ></button>
        </div>
      </section>

      <section class="settings-section">
        <header class="section-head">
          <h2>Game catalog</h2>
          <p>The list of games Discord can detect.</p>
        </header>

        <div class="stat-list">
          <div class="stat-row">
            <span>Games indexed</span>
            <strong class="mono">{{ formatNumber(state.gameCount) }}</strong>
          </div>
          <div class="stat-row">
            <span>Source</span>
            <strong :title="sourceLabel">{{ sourceLabel }}</strong>
          </div>
          <div class="stat-row">
            <span>Last refreshed</span>
            <strong>{{ updatedLabel }}</strong>
          </div>
        </div>

        <div class="setting-row">
          <div class="row-copy">
            <strong>Refresh automatically</strong>
            <span>Sync in the background when the cached list gets old.</span>
          </div>
          <button
            :class="['switch', { on: state.settings.autoRefresh }]"
            type="button"
            role="switch"
            aria-label="Refresh game catalog automatically"
            :aria-checked="state.settings.autoRefresh"
            @click="toggleAutoRefresh"
          ></button>
        </div>

        <div class="section-actions">
          <button
            class="btn btn-secondary btn-sm"
            type="button"
            :disabled="state.refreshing"
            @click="refreshGames(true)"
          >
            <Icon name="refresh" :size="12" :class="{ spin: state.refreshing }" />
            {{ state.refreshing ? 'Syncing...' : 'Refresh now' }}
          </button>
          <span class="note">{{ state.refreshMessage || `Last synced ${updatedExact}` }}</span>
        </div>
      </section>

      <section class="settings-section">
        <header class="section-head">
          <h2>Sessions</h2>
          <p>Runners that Discord can currently see.</p>
        </header>

        <div class="setting-row no-border">
          <div class="row-copy">
            <strong>
              {{
                runningCount > 0
                  ? `${runningCount} active session${runningCount === 1 ? '' : 's'}`
                  : 'No active sessions'
              }}
            </strong>
            <span>
              {{
                runningCount > 0
                  ? 'Discord can see these games right now.'
                  : 'Launch a game from the library to start one.'
              }}
            </span>
          </div>
          <button
            v-if="runningCount > 0"
            class="btn btn-danger btn-sm"
            type="button"
            :disabled="Boolean(state.busyKey)"
            @click="stopAllSessions"
          >
            <Icon name="stop" :size="11" />
            Stop all
          </button>
        </div>

        <div class="divider"></div>

        <div class="data-row">
          <div class="row-copy">
            <strong>Runner template</strong>
            <span class="mono-path" :title="state.appInfo?.runnerPath">
              {{ state.appInfo?.runnerPath || 'resources/runner.exe' }}
            </span>
          </div>
          <button
            class="icon-btn"
            type="button"
            title="Reveal runner"
            aria-label="Reveal runner template"
            :disabled="!state.appInfo?.runnerPath"
            @click="revealRunner"
          >
            <Icon name="external" :size="13" />
          </button>
        </div>

        <div class="data-row">
          <div class="row-copy">
            <strong>Data folder</strong>
            <span class="mono-path" :title="state.appInfo?.userData">
              {{ state.appInfo?.userData || 'Loading...' }}
            </span>
          </div>
          <button
            class="icon-btn"
            type="button"
            title="Open data folder"
            aria-label="Open data folder"
            :disabled="!state.appInfo?.userData"
            @click="openDataFolder"
          >
            <Icon name="folder" :size="13" />
          </button>
        </div>
      </section>

      <section class="settings-section">
        <div class="about-head">
          <img :src="logoUrl" alt="" class="about-logo" />
          <div>
            <h2>Questline</h2>
            <span class="about-version">
              Version {{ state.appInfo?.version || '1.0.0' }} · {{ platformLabel }}
            </span>
          </div>
        </div>

        <p class="about-copy">
          An independent desktop companion for Discord quests. Questline prepares a named process
          so Discord's own detection can see an activity. It never touches your Discord account,
          tokens, or quest data.
        </p>

        <div class="about-links">
          <a href="https://github.com/ibrahimarchive/questline" target="_blank" rel="noreferrer">
            GitHub repository
            <Icon name="external" :size="10" />
          </a>
          <a href="https://discord.com/terms" target="_blank" rel="noreferrer">
            Discord Terms
            <Icon name="external" :size="10" />
          </a>
        </div>

        <p class="disclaimer">
          Use at your own risk. Automated game detection may conflict with Discord's Terms of
          Service. Quest credit is always decided by Discord. MIT licensed.
        </p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.settings-page {
  padding-bottom: 8px;
}

.settings-column {
  display: flex;
  max-width: 720px;
  margin: 0 auto;
  flex-direction: column;
  gap: 14px;
}

.settings-section {
  padding: 18px 20px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--base);
}

.section-head h2 {
  color: var(--text);
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.section-head p {
  margin-top: 2px;
  color: var(--overlay1);
  font-size: 11.5px;
}

.setting-block {
  margin-top: 14px;
}

.setting-label {
  display: block;
  margin-bottom: 6px;
  color: var(--overlay1);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.path-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.path-row .mono-path {
  flex: 1;
  min-width: 0;
}

.inline-actions {
  display: flex;
  gap: 6px;
  margin-top: 8px;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding-top: 14px;
  margin-top: 14px;
  border-top: 1px solid var(--line);
}

.setting-row.no-border {
  padding-top: 0;
  margin-top: 12px;
  border-top: 0;
}

.row-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 2px;
}

.row-copy strong {
  color: var(--text-soft);
  font-size: 12.5px;
  font-weight: 600;
}

.row-copy span {
  color: var(--overlay1);
  font-size: 11px;
  line-height: 1.45;
}

.stat-list {
  margin-top: 12px;
}

.stat-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 0;
  border-bottom: 1px solid var(--line);
  font-size: 11.5px;
}

.stat-row:last-child {
  border-bottom: 0;
}

.stat-row span {
  color: var(--overlay1);
}

.stat-row strong {
  overflow: hidden;
  min-width: 0;
  color: var(--text-soft);
  font-size: 11.5px;
  font-weight: 500;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.section-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding-top: 12px;
  margin-top: 10px;
  border-top: 1px solid var(--line);
}

.note {
  color: var(--overlay1);
  font-size: 10.5px;
}

.divider {
  height: 1px;
  margin: 12px 0;
  background: var(--line);
}

.data-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
}

.data-row .row-copy strong {
  font-size: 11.5px;
}

.data-row .mono-path {
  padding: 0;
  background: transparent;
  color: var(--overlay1);
  font-size: 10.5px;
}

.about-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.about-logo {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-sm);
}

.about-head h2 {
  color: var(--text);
  font-size: 13.5px;
  font-weight: 600;
}

.about-version {
  display: block;
  margin-top: 1px;
  color: var(--overlay1);
  font-size: 10.5px;
}

.about-copy {
  margin-top: 12px;
  color: var(--text-muted);
  font-size: 11.5px;
  line-height: 1.6;
}

.about-links {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 12px;
}

.about-links a {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--mauve);
  font-size: 11px;
  font-weight: 500;
}

.about-links a:hover {
  text-decoration: underline;
}

.disclaimer {
  padding-top: 10px;
  margin-top: 12px;
  border-top: 1px solid var(--line);
  color: var(--overlay1);
  font-size: 10.5px;
  line-height: 1.5;
}
</style>
