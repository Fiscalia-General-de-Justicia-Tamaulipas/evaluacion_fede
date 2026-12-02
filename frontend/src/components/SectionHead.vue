<script setup lang="ts">
/** Encabezado de sección: número, rótulo y filete. */
defineProps<{ number?: string; label: string; dark?: boolean }>();
</script>

<template>
  <div class="flex items-center gap-4">
    <span v-if="number" class="font-serif text-sm" :class="dark ? 'text-white/40' : 'text-ink-400'">{{ number }}</span>
    <span class="kicker" :class="dark ? '!text-white/60' : ''">{{ label }}</span>
    <span class="h-px flex-1" :class="dark ? 'bg-white/15' : 'bg-ink-200'" />
  </div>
</template>
