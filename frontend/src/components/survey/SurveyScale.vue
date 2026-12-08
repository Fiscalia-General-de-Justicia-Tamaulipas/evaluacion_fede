<script setup lang="ts">
import { Check } from '@lucide/vue';
import { surveyScale, type SurveyScaleValue } from '../../data/survey';

/**
 * Escala de valoración en escalera: la altura de cada peldaño es su valor,
 * así el orden se lee sin depender del color. En pantallas angostas la
 * escalera se acuesta y cada peldaño ocupa un renglón.
 */
defineProps<{ modelValue?: SurveyScaleValue; label: string; disabled?: boolean }>();
defineEmits<{ 'update:modelValue': [value: SurveyScaleValue] }>();
</script>

<template>
  <div>
    <!-- Escalera (tableta y escritorio) -->
    <div class="hidden grid-cols-5 sm:grid" role="radiogroup" :aria-label="label">
      <button
        v-for="s in surveyScale"
        :key="s.value"
        type="button"
        role="radio"
        :aria-checked="modelValue === s.value"
        :disabled="disabled"
        class="group flex flex-col items-stretch disabled:cursor-wait"
        @click="$emit('update:modelValue', s.value)"
      >
        <span class="flex h-40 items-end border-b-2 border-ink-900 px-1.5">
          <span
            class="flex w-full items-end justify-center border border-b-0 pb-2 font-serif text-lg leading-none font-semibold transition-colors duration-150"
            :class="
              modelValue === s.value
                ? 'border-ink-900 bg-ink-900 text-white'
                : 'border-ink-400 bg-white text-ink-600 group-hover:border-ink-900 group-hover:bg-ink-100 group-hover:text-ink-950'
            "
            :style="{ height: `${s.value * 20}%` }"
            aria-hidden="true"
          >
            {{ s.value }}
          </span>
        </span>
        <span
          class="flex min-h-12 items-start justify-center gap-1 px-1 pt-3 text-center text-[13px] leading-4"
          :class="modelValue === s.value ? 'font-semibold text-ink-950' : 'font-medium text-ink-600 group-hover:text-ink-950'"
        >
          <Check v-if="modelValue === s.value" :size="14" :stroke-width="2.5" class="mt-px shrink-0" />
          {{ s.label }}
        </span>
      </button>
    </div>

    <!-- Escalera acostada (móvil) -->
    <div class="grid gap-2 sm:hidden" role="radiogroup" :aria-label="label">
      <button
        v-for="s in surveyScale"
        :key="s.value"
        type="button"
        role="radio"
        :aria-checked="modelValue === s.value"
        :disabled="disabled"
        class="flex min-h-12 items-center gap-3 rounded-[3px] border px-3 text-left transition-colors duration-150 disabled:cursor-wait"
        :class="modelValue === s.value ? 'border-ink-950 bg-ink-900 text-white' : 'border-ink-400 bg-white text-ink-800'"
        @click="$emit('update:modelValue', s.value)"
      >
        <span
          aria-hidden="true"
          class="grid size-7 shrink-0 place-items-center rounded-[2px] border font-serif text-sm font-semibold"
          :class="modelValue === s.value ? 'border-white bg-white text-ink-950' : 'border-ink-300 text-ink-600'"
        >
          <Check v-if="modelValue === s.value" :size="15" :stroke-width="2.5" />
          <template v-else>{{ s.value }}</template>
        </span>
        <span class="w-[7.25rem] shrink-0 text-[15px] font-semibold">{{ s.label }}</span>
        <span class="flex-1">
          <span class="block h-2.5" :class="modelValue === s.value ? 'bg-white' : 'bg-ink-400'" :style="{ width: `${s.value * 20}%` }" />
        </span>
      </button>
    </div>
  </div>
</template>
