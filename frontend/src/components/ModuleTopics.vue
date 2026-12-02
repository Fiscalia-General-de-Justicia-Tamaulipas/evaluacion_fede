<script setup lang="ts">
import { ref } from 'vue';
import { ChevronDown } from '@lucide/vue';
import type { StudyPlanTopic } from '../data/catalog';

/** Temas del plan de estudios: subtemas visibles y objetivos desplegables. */
defineProps<{ topics: StudyPlanTopic[] }>();
const open = ref<Set<string>>(new Set());
function toggle(title: string) {
  const s = new Set(open.value);
  if (s.has(title)) s.delete(title);
  else s.add(title);
  open.value = s;
}
const number = (t: string) => t.match(/^(\d+)\./)?.[1] ?? '';
const plain = (t: string) => t.replace(/^\d+\.\s*/, '');
</script>

<template>
  <ol>
    <li v-for="t in topics" :key="t.title" class="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 border-b border-ink-100 py-6 last:border-b-0">
      <span class="font-serif text-2xl leading-7 text-ink-400">{{ number(t.title).padStart(2, '0') }}</span>
      <div class="min-w-0">
        <h3 class="font-sans text-base leading-7 font-semibold text-ink-950">{{ plain(t.title) }}</h3>
        <ul v-if="t.subtopics.length" class="mt-3 space-y-1.5">
          <li v-for="s in t.subtopics" :key="s" class="flex gap-3 text-[15px] leading-7 text-ink-700">
            <span class="mt-[13px] h-px w-3 shrink-0 bg-ink-400" />
            <span>{{ s.replace(/^[\d.]+\s*/, '') }}</span>
          </li>
        </ul>
        <button
          class="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-ink-700 uppercase hover:text-ink-950"
          :aria-expanded="open.has(t.title)"
          @click="toggle(t.title)"
        >
          Objetivos de aprendizaje <ChevronDown :size="14" class="transition" :class="open.has(t.title) ? 'rotate-180' : ''" />
        </button>
        <div v-show="open.has(t.title)" class="mt-4 border-l-2 border-ink-900 bg-ink-50 px-5 py-4 text-[15px] leading-7">
          <p class="kicker">Objetivo general</p>
          <p class="mt-1 text-ink-800">{{ t.generalObjective.text }}</p>
          <template v-if="t.specificObjectives.length">
            <p class="kicker mt-4">Objetivos específicos</p>
            <ol class="mt-1 space-y-1.5">
              <li v-for="o in t.specificObjectives" :key="o.code" class="flex gap-3 text-ink-800">
                <span class="shrink-0 font-semibold text-ink-500 tabular-nums">{{ o.code }}</span> {{ o.text }}
              </li>
            </ol>
          </template>
        </div>
      </div>
    </li>
  </ol>
</template>
