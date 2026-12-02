<script setup lang="ts">
import { CheckCircle2, CircleDashed, PlayCircle, ClipboardCheck, Clock } from '@lucide/vue';
import { statusLabel, type ModuleStatus } from '../lib/store';

defineProps<{ status: ModuleStatus; dark?: boolean }>();

const icons = {
  nuevo: CircleDashed,
  'en-curso': PlayCircle,
  'listo-para-evaluar': ClipboardCheck,
  evaluando: Clock,
  concluido: CheckCircle2,
};
const light: Record<ModuleStatus, string> = {
  nuevo: 'bg-ink-100 text-ink-600',
  'en-curso': 'bg-accent-50 text-accent-700',
  'listo-para-evaluar': 'bg-accent-600 text-white',
  evaluando: 'bg-accent-50 text-accent-700',
  concluido: 'bg-gold-100 text-gold-700',
};
</script>

<template>
  <span class="chip" :class="dark ? 'bg-white/10 text-white' : light[status]">
    <component :is="icons[status]" :size="14" /> {{ statusLabel[status] }}
  </span>
</template>
