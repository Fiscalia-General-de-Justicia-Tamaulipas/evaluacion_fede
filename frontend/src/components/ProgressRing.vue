<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{ value: number; size?: number; stroke?: number; dark?: boolean }>(), {
  size: 56,
  stroke: 5,
});
const r = computed(() => (props.size - props.stroke) / 2);
const c = computed(() => 2 * Math.PI * r.value);
const offset = computed(() => c.value * (1 - Math.min(Math.max(props.value, 0), 100) / 100));
</script>

<template>
  <div class="relative grid shrink-0 place-items-center" :style="{ width: `${size}px`, height: `${size}px` }">
    <svg :width="size" :height="size" class="-rotate-90" aria-hidden="true">
      <circle :cx="size / 2" :cy="size / 2" :r="r" fill="none" :stroke-width="stroke" :class="dark ? 'stroke-white/15' : 'stroke-ink-200'" />
      <circle
        :cx="size / 2"
        :cy="size / 2"
        :r="r"
        fill="none"
        :stroke-width="stroke"
        stroke-linecap="round"
        :stroke-dasharray="c"
        :stroke-dashoffset="offset"
        class="transition-[stroke-dashoffset] duration-700"
        :class="value >= 100 ? 'stroke-gold-500' : 'stroke-accent-500'"
      />
    </svg>
    <span class="absolute text-xs font-bold" :class="dark ? 'text-white' : 'text-ink-900'">
      <slot>{{ Math.round(value) }}%</slot>
    </span>
  </div>
</template>
