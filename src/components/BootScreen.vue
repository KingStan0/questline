<script setup lang="ts">
import logoUrl from '@/assets/logo.svg'
import { state } from '@/store'
</script>

<template>
  <div class="boot-screen">
    <div class="drag-strip" aria-hidden="true"></div>

    <div class="boot-content">
      <img :src="logoUrl" alt="" class="boot-mark" />
      <h1>Questline</h1>
      <p>{{ state.bootStep }}</p>
      <div class="boot-progress"><span></span></div>
    </div>

    <span class="boot-foot">v{{ state.appInfo?.version || '1.0.0' }}</span>
  </div>
</template>

<style scoped>
.boot-screen {
  position: fixed;
  inset: 0;
  z-index: 300;
  display: grid;
  place-items: center;
  color: var(--text);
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

.boot-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.boot-mark {
  width: 52px;
  height: 52px;
  border-radius: 12px;
}

.boot-content h1 {
  margin-top: 14px;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.boot-content p {
  margin-top: 5px;
  color: var(--overlay1);
  font-size: 12px;
}

.boot-progress {
  width: 180px;
  height: 3px;
  margin-top: 18px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--surface0);
}

.boot-progress span {
  display: block;
  width: 40%;
  height: 100%;
  border-radius: 999px;
  background: var(--mauve);
  animation: boot-progress 1.4s var(--ease) infinite;
}

@keyframes boot-progress {
  0% {
    transform: translateX(-110%);
  }
  100% {
    transform: translateX(360%);
  }
}

.boot-foot {
  position: absolute;
  bottom: 18px;
  color: var(--overlay1);
  font-size: 10.5px;
}

@media (prefers-reduced-motion: reduce) {
  .boot-progress span {
    width: 100%;
    animation: none;
  }
}
</style>
