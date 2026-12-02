<script setup lang="ts">
import { toRef } from 'vue';
import { RouterLink } from 'vue-router';
import { PlayCircle, ListChecks, BookOpenText, ArrowRight } from '@lucide/vue';
import type { Course, Module } from '../data/catalog';
import { useModuleAction } from '../composables/useModuleAction';
import { useVideoDuration } from '../composables/useVideoDuration';
import { formatDuration } from '../lib/format';
import ProgressRing from './ProgressRing.vue';
import StatusChip from './StatusChip.vue';

const props = defineProps<{ course: Course; module: Module }>();
const { status, percent, action } = useModuleAction(toRef(props, 'course'), toRef(props, 'module'));
const duration = useVideoDuration(props.module.video.src);
</script>

<template>
  <article class="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-ink-900/10">
    <RouterLink :to="action.to" class="relative block aspect-[16/8] overflow-hidden bg-ink-900" tabindex="-1" aria-hidden="true">
      <div class="bg-grid absolute inset-0" />
      <div class="absolute -top-10 -right-10 size-48 rounded-full bg-accent-600/40 blur-3xl" />
      <img src="/logo_fede.png" alt="" class="logo-invert absolute -right-6 -bottom-4 h-32 w-auto opacity-[0.07]" />
      <div class="relative flex h-full flex-col justify-between p-5">
        <div class="flex items-center justify-between">
          <span class="text-xs font-semibold tracking-[0.2em] text-white/60 uppercase">Módulo {{ module.number }}</span>
          <StatusChip :status="status" dark />
        </div>
        <span class="grid size-12 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition group-hover:scale-110 group-hover:bg-accent-600">
          <PlayCircle :size="26" />
        </span>
      </div>
    </RouterLink>
    <div class="flex flex-1 flex-col p-5">
      <h3 class="text-lg leading-snug font-bold text-ink-900">{{ module.title }}</h3>
      <p class="mt-2 line-clamp-3 text-sm leading-6 text-ink-500">{{ module.summary }}</p>
      <ul class="mt-4 mb-5 flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-ink-600">
        <li class="flex items-center gap-1.5"><BookOpenText :size="15" /> {{ module.topics.length }} temas</li>
        <li class="flex items-center gap-1.5"><PlayCircle :size="15" /> Video{{ duration ? ` · ${formatDuration(duration)}` : '' }}</li>
        <li v-if="module.evaluation.enabled" class="flex items-center gap-1.5">
          <ListChecks :size="15" /> {{ module.evaluation.questions }} reactivos
        </li>
      </ul>
      <div class="mt-auto flex flex-wrap items-center gap-4 border-t border-ink-100 pt-4">
        <ProgressRing :value="percent" :size="44" :stroke="4" />
        <RouterLink :to="action.to" class="btn-primary ml-auto">
          {{ action.label }} <ArrowRight :size="16" />
        </RouterLink>
      </div>
    </div>
  </article>
</template>
