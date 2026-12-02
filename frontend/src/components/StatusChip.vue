<script setup lang="ts">
import { stateLabel, type ModuleState } from '../lib/progress';

defineProps<{ state: ModuleState; dark?: boolean }>();

// En escala de grises el estado se distingue por relleno, no por color.
const light: Record<ModuleState, string> = {
  'sin-sesion': 'border-ink-300 text-ink-600',
  disponible: 'border-ink-300 text-ink-600',
  bloqueado: 'border-dashed border-ink-300 text-ink-500',
  'en-curso': 'border-ink-900 text-ink-900',
  acreditado: 'border-ink-900 bg-ink-900 text-white',
  agotado: 'border-ink-900 bg-ink-100 text-ink-900',
};
const onDark: Record<ModuleState, string> = {
  'sin-sesion': 'border-white/50 text-white',
  disponible: 'border-white/50 text-white',
  bloqueado: 'border-dashed border-white/50 text-white/85',
  'en-curso': 'border-white text-white',
  acreditado: 'border-white bg-white text-ink-950',
  agotado: 'border-white bg-white/20 text-white',
};
</script>

<template>
  <span class="tag" :class="dark ? onDark[state] : light[state]">{{ stateLabel[state] }}</span>
</template>
