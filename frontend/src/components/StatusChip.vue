<script setup lang="ts">
import { statusLabel, type ModuleStatus } from '../lib/store';

defineProps<{ status: ModuleStatus; dark?: boolean }>();

// En escala de grises el estado se distingue por relleno, no por color.
const light: Record<ModuleStatus, string> = {
  nuevo: 'border-ink-300 text-ink-500',
  'en-curso': 'border-ink-900 text-ink-900',
  'listo-para-evaluar': 'border-ink-900 bg-ink-900 text-white',
  evaluando: 'border-ink-900 text-ink-900',
  concluido: 'border-ink-900 bg-ink-900 text-white',
};
const onDark: Record<ModuleStatus, string> = {
  nuevo: 'border-white/30 text-white/70',
  'en-curso': 'border-white text-white',
  'listo-para-evaluar': 'border-white bg-white text-ink-950',
  evaluando: 'border-white text-white',
  concluido: 'border-white bg-white text-ink-950',
};
</script>

<template>
  <span class="tag" :class="dark ? onDark[status] : light[status]">{{ statusLabel[status] }}</span>
</template>
