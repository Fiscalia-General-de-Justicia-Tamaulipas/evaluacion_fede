<script setup lang="ts">
import { computed, toRef } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, Building2, Layers, ListChecks, Scale } from '@lucide/vue';
import type { Course } from '../data/catalog';
import { useCourseProgress } from '../composables/useCourseProgress';
import ProgressRing from './ProgressRing.vue';

/** featured: diseño horizontal amplio, para cuando el catálogo tiene pocos cursos. */
const props = defineProps<{ course: Course; featured?: boolean }>();
const { percent, completed, started, next } = useCourseProgress(toRef(props, 'course'));
const questions = computed(() => props.course.modules.reduce((t, m) => t + (m.evaluation.enabled ? m.evaluation.questions : 0), 0));
</script>

<template>
  <article
    class="card group overflow-hidden transition hover:shadow-xl hover:shadow-ink-900/10"
    :class="featured ? 'grid lg:grid-cols-[1.05fr_1fr]' : 'flex flex-col'"
  >
    <!-- Portada generada con CSS: no depende de imágenes. -->
    <RouterLink
      :to="{ name: 'course', params: { courseId: course.id } }"
      class="relative isolate flex flex-col justify-between overflow-hidden bg-ink-950 p-6 text-white sm:p-8"
      :class="featured ? 'min-h-72' : 'min-h-56'"
    >
      <div class="bg-grid absolute inset-0 -z-10" />
      <div class="absolute -top-16 -left-16 -z-10 size-72 rounded-full bg-accent-600/40 blur-3xl transition duration-700 group-hover:bg-accent-500/50" />
      <div class="absolute -right-10 -bottom-20 -z-10 size-64 rounded-full bg-gold-500/15 blur-3xl" />
      <img src="/logo_fgjtam.png" alt="" aria-hidden="true" class="logo-invert absolute -right-16 bottom-0 -z-10 h-56 w-auto opacity-[0.06]" />

      <div class="flex flex-wrap items-center gap-2">
        <span class="chip bg-white/10 text-white"><Scale :size="14" /> {{ course.area }}</span>
        <span v-if="completed === course.modules.length && started" class="chip bg-gold-500 text-ink-950">Concluido</span>
      </div>
      <div class="mt-10">
        <h3 class="max-w-xl font-bold tracking-tight text-balance" :class="featured ? 'text-2xl sm:text-3xl' : 'text-xl'">
          {{ course.title }}
        </h3>
        <p class="mt-3 text-sm text-white/60">{{ course.issuer }}</p>
      </div>
    </RouterLink>

    <div class="flex flex-col p-6 sm:p-8">
      <p class="text-sm leading-6 text-ink-600" :class="featured ? '' : 'line-clamp-3'">{{ course.description }}</p>

      <dl class="mt-6 grid grid-cols-3 gap-3">
        <div class="rounded-xl bg-ink-50 p-3">
          <dt class="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-ink-500 uppercase"><Layers :size="13" /> Módulos</dt>
          <dd class="mt-1 text-xl font-bold text-ink-900">{{ course.modules.length }}</dd>
        </div>
        <div class="rounded-xl bg-ink-50 p-3">
          <dt class="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-ink-500 uppercase"><ListChecks :size="13" /> Reactivos</dt>
          <dd class="mt-1 text-xl font-bold text-ink-900">{{ questions }}</dd>
        </div>
        <div class="rounded-xl bg-ink-50 p-3">
          <dt class="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-ink-500 uppercase"><Building2 :size="13" /> Emisor</dt>
          <dd class="mt-1 text-xl font-bold text-ink-900">FEDE</dd>
        </div>
      </dl>

      <ol v-if="featured" class="mt-6 space-y-2">
        <li v-for="m in course.modules" :key="m.id" class="flex items-center gap-3 rounded-xl border border-ink-100 p-3">
          <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-ink-900 text-xs font-bold text-white">{{ m.number }}</span>
          <span class="text-sm font-medium text-ink-800">{{ m.title }}</span>
        </li>
      </ol>

      <div class="mt-auto flex flex-wrap items-center gap-3 pt-6">
        <ProgressRing v-if="started" :value="percent" :size="44" :stroke="4" />
        <RouterLink :to="next.to" class="btn-primary">{{ next.label }} <ArrowRight :size="16" /></RouterLink>
        <RouterLink :to="{ name: 'course', params: { courseId: course.id } }" class="btn-ghost">Ver temario</RouterLink>
      </div>
    </div>
  </article>
</template>
