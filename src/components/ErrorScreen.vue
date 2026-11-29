<script setup lang="ts">
import { ref } from 'vue'
import Icon from './Icon.vue'
import { initialize, state } from '@/store'

const retrying = ref(false)

async function retry() {
  if (retrying.value) return
  retrying.value = true
  await initialize(true)
  retrying.value = false
}

function quit() {
  window.close()
}
</script>

<template>
  <div class="error-screen">
    <div class="drag-strip" aria-hidden="true"></div>

    <div class="error-card">
      <span class="error-icon"><Icon name="alert" :size="22" /></span>
      <h1>Questline could not start</h1>
      <p class="error-message">{{ state.fatalError || 'An unknown error interrupted startup.' }}</p>

      <div class="error-hints">
        <strong>Try this</strong>
        <ul>
          <li>Close any other Questline window and open the app again.</li>
          <li>Make sure the <span class="mono">resources</span> folder is next to the app.</li>
          <li>Run <span class="mono">npm install</span> and start the app from its project folder.</li>
        </ul>
      </div>

      <div class="error-actions">
        <button class="btn btn-primary" type="button" :disabled="retrying" @click="retry">
          <Icon name="refresh" :size="14" :class="{ spin: retrying }" />
          {{ retrying ? 'Retrying...' : 'Try again' }}
        </button>
        <button class="btn btn-secondary" type="button" @click="quit">Close app</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.error-screen {
  position: fixed;
  inset: 0;
  z-index: 300;
  display: grid;
  place-items: center;
  padding: 30px;
  background: var(--base);
}

.drag-strip {
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  z-index: 2;
  height: 40px;
  -webkit-app-region: drag;
}

.error-card {
  width: min(460px, 100%);
  padding: 24px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-lg);
  background: var(--mantle);
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.45);
}

.error-icon {
  display: grid;
  width: 42px;
  height: 42px;
  margin-bottom: 14px;
  place-items: center;
  border-radius: var(--radius-md);
  color: var(--red);
  background: var(--red-soft);
}

.error-card h1 {
  color: var(--text);
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.error-message {
  padding: 10px 12px;
  margin-top: 12px;
  border-radius: var(--radius-sm);
  color: var(--text-soft);
  background: var(--crust);
  font-family: var(--font-mono);
  font-size: 11.5px;
  line-height: 1.55;
  word-break: break-word;
}

.error-hints {
  margin-top: 16px;
}

.error-hints strong {
  color: var(--overlay1);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.error-hints ul {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 7px;
}

.error-hints li {
  position: relative;
  padding-left: 12px;
  color: var(--text-muted);
  font-size: 11.5px;
  line-height: 1.5;
}

.error-hints li::before {
  content: "";
  position: absolute;
  top: 7px;
  left: 1px;
  width: 3px;
  height: 3px;
  border-radius: 999px;
  background: var(--overlay0);
}

.error-actions {
  display: flex;
  gap: 8px;
  margin-top: 20px;
}
</style>
