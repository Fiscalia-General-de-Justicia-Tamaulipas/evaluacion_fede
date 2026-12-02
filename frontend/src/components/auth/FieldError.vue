<script setup lang="ts">
import { AlertTriangle, CheckCircle2, Info } from '@lucide/vue';

/** Aviso de formulario en escala de grises: el tipo se distingue por ícono y borde. */
defineProps<{ kind?: 'error' | 'success' | 'info' }>();
</script>

<template>
  <p
    class="flex gap-2.5 border-l-2 px-4 py-3 text-sm leading-6"
    :class="kind === 'error' || !kind ? 'border-ink-900 bg-ink-100 font-semibold text-ink-950' : 'border-ink-400 bg-ink-50 text-ink-800'"
    :role="kind === 'error' || !kind ? 'alert' : 'status'"
  >
    <AlertTriangle v-if="kind === 'error' || !kind" :size="17" class="mt-0.5 shrink-0" />
    <CheckCircle2 v-else-if="kind === 'success'" :size="17" class="mt-0.5 shrink-0" />
    <Info v-else :size="17" class="mt-0.5 shrink-0" />
    <span><slot /></span>
  </p>
</template>
