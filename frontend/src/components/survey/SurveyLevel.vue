<script setup lang="ts">
import { surveyScale, type SurveyScaleValue } from '../../data/survey';

/**
 * Miniatura de la escala. Con `value`, el peldaño elegido va relleno y acompaña
 * a su etiqueta; con `solid`, todos van rellenos (emblema de la encuesta).
 */
defineProps<{ value?: SurveyScaleValue; solid?: boolean }>();
</script>

<template>
  <span class="inline-flex h-4 shrink-0 items-end gap-[2px]" aria-hidden="true">
    <span
      v-for="s in surveyScale"
      :key="s.value"
      class="w-1"
      :class="solid || value === s.value ? 'bg-ink-900' : 'bg-ink-300'"
      :style="{ height: `${s.value * 20}%` }"
    />
  </span>
</template>
