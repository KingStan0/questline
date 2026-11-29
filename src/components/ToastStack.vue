<script setup lang="ts">
import Icon from './Icon.vue'
import { dismissToast, state } from '@/store'

function iconFor(type: 'success' | 'error' | 'info' | 'warning') {
  if (type === 'success') return 'check'
  if (type === 'error' || type === 'warning') return 'alert'
  return 'info'
}
</script>

<template>
  <div class="toast-stack" aria-live="polite">
    <TransitionGroup name="toast">
      <article v-for="toast in state.toasts" :key="toast.id" class="toast" :class="toast.type">
        <span class="toast-icon">
          <Icon :name="iconFor(toast.type)" :size="14" />
        </span>

        <div class="toast-copy">
          <strong>{{ toast.title }}</strong>
          <p v-if="toast.message">{{ toast.message }}</p>
        </div>

        <button
          class="toast-close"
          type="button"
          aria-label="Dismiss notification"
          @click="dismissToast(toast.id)"
        >
          <Icon name="x" :size="11" />
        </button>
      </article>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  top: 58px;
  right: 16px;
  z-index: 200;
  display: flex;
  width: min(320px, calc(100vw - 32px));
  flex-direction: column;
  gap: 6px;
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 10px 11px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  background: var(--mantle);
  box-shadow: 0 12px 34px rgba(0, 0, 0, 0.38);
  pointer-events: auto;
}

.toast-icon {
  display: grid;
  width: 24px;
  height: 24px;
  flex: none;
  place-items: center;
  border-radius: var(--radius-sm);
  color: var(--blue);
  background: var(--blue-soft);
}

.toast.success .toast-icon {
  color: var(--green);
  background: var(--green-soft);
}

.toast.error .toast-icon {
  color: var(--red);
  background: var(--red-soft);
}

.toast.warning .toast-icon {
  color: var(--yellow);
  background: var(--yellow-soft);
}

.toast-copy {
  min-width: 0;
  flex: 1;
  padding-top: 1px;
}

.toast-copy strong {
  display: block;
  color: var(--text);
  font-size: 12px;
  font-weight: 600;
}

.toast-copy p {
  margin-top: 1px;
  color: var(--overlay1);
  font-size: 11px;
  line-height: 1.45;
  word-break: break-word;
}

.toast-close {
  display: grid;
  width: 20px;
  height: 20px;
  flex: none;
  place-items: center;
  border-radius: 4px;
  color: var(--overlay0);
}

.toast-close:hover {
  color: var(--text);
  background: var(--surface0);
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.16s ease,
    transform 0.16s var(--ease);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(10px);
}
</style>
