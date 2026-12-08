<script setup lang="ts">
import { toRef } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, BookOpenText, FileText, Lock, Play, PlayCircle } from '@lucide/vue';
import { MAX_ATTEMPTS, PASSING_SCORE, type Course, type Module } from '../data/catalog';
import { useModuleAction } from '../composables/useModuleAction';
import { useVideoDuration } from '../composables/useVideoDuration';
import { formatDuration } from '../lib/format';
import { attemptsUsed } from '../lib/progress';
import { roman } from '../lib/topics';
import StatusChip from './StatusChip.vue';
import CourseCover from './CourseCover.vue';

const props = defineProps<{ course: Course; module: Module }>();
const { status, state, action } = useModuleAction(toRef(props, 'course'), toRef(props, 'module'));
const duration = useVideoDuration(props.module.video.src);
</script>

<template>
  <article class="card group flex flex-col overflow-hidden transition" :class="state === 'bloqueado' ? '' : 'hover:border-ink-900 hover:shadow-doc'">
    <component :is="action.to ? RouterLink : 'div'" :to="action.to ?? undefined" class="block" tabindex="-1" aria-hidden="true">
      <CourseCover :cover="course.cover" class="flex aspect-[16/7] flex-col justify-between p-6">
        <div class="flex items-center justify-between gap-3">
          <span class="kicker !text-white/80">Módulo {{ roman(module.number) }}</span>
          <StatusChip :state="state" dark />
        </div>
        <span class="grid size-12 place-items-center rounded-full border border-white/60 text-white transition group-hover:bg-white group-hover:text-ink-950">
          <Lock v-if="state === 'bloqueado'" :size="18" />
          <Play v-else :size="18" fill="currentColor" class="ml-0.5" />
        </span>
      </CourseCover>
    </component>
    <div class="flex flex-1 flex-col p-6 sm:p-7">
      <h3 class="font-serif text-2xl leading-snug font-semibold">{{ module.title }}</h3>
      <p class="mt-3 text-[15px] leading-7 text-ink-600">{{ module.summary }}</p>
      <ul class="mt-5 mb-6 flex flex-wrap gap-x-6 gap-y-2 text-[13px] font-medium text-ink-600">
        <li class="flex items-center gap-2"><BookOpenText :size="15" /> {{ module.topics.length }} {{ module.topics.length === 1 ? 'tema' : 'temas' }}</li>
        <li class="flex items-center gap-2"><PlayCircle :size="15" /> Video{{ duration ? ` · ${formatDuration(duration)}` : '' }}</li>
        <li v-if="module.documents.length" class="flex items-center gap-2"><FileText :size="15" /> {{ module.documents.length }} documentos</li>
      </ul>

      <dl v-if="status" class="mb-6 grid grid-cols-2 divide-x divide-ink-200 border-y border-ink-200 text-sm">
        <div class="py-3 pr-4">
          <dt class="kicker">Intentos</dt>
          <dd class="mt-1 font-semibold text-ink-950 tabular-nums">{{ attemptsUsed(status) }} de {{ MAX_ATTEMPTS }}</dd>
        </div>
        <div class="py-3 pl-4">
          <dt class="kicker">Mejor calificación</dt>
          <dd class="mt-1 font-semibold text-ink-950 tabular-nums">{{ status.best_score != null ? `${status.best_score} / 100` : '—' }}</dd>
        </div>
      </dl>
      <p v-else class="mb-6 text-sm text-ink-500">Calificación mínima: {{ PASSING_SCORE }} de 100 · {{ MAX_ATTEMPTS }} intentos.</p>

      <div class="mt-auto">
        <RouterLink v-if="action.to" :to="action.to" class="btn-primary w-full sm:w-auto">{{ action.label }} <ArrowRight :size="16" /></RouterLink>
        <p v-else class="flex items-center gap-2 border border-dashed border-ink-300 px-4 py-3 text-sm font-semibold text-ink-600"><Lock :size="15" /> {{ action.label }}</p>
      </div>
    </div>
  </article>
</template>
