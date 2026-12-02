<script setup lang="ts">
import { computed, toRef } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight } from '@lucide/vue';
import type { Course } from '../data/catalog';
import { useCourseProgress } from '../composables/useCourseProgress';
import { roman } from '../lib/topics';
import CourseCover from './CourseCover.vue';

/** featured: ficha horizontal amplia para cuando el catálogo tiene pocos cursos. */
const props = defineProps<{ course: Course; featured?: boolean }>();
const { percent, completed, started, next } = useCourseProgress(toRef(props, 'course'));
const questions = computed(() => props.course.modules.reduce((t, m) => t + (m.evaluation.enabled ? m.evaluation.questions : 0), 0));
const topics = computed(() => props.course.modules.reduce((t, m) => t + m.topics.length, 0));
</script>

<template>
  <article class="card group overflow-hidden transition hover:border-ink-900 hover:shadow-doc" :class="featured ? 'grid lg:grid-cols-[0.9fr_1.1fr]' : 'flex flex-col'">
    <RouterLink :to="{ name: 'course', params: { courseId: course.id } }" class="block">
      <CourseCover :cover="course.cover" class="flex h-full flex-col justify-between gap-8 p-7 sm:p-9" :class="featured ? 'min-h-80' : 'min-h-60'">
        <div class="flex items-center justify-between gap-3">
          <span class="kicker !text-white/80">{{ course.area }}</span>
          <span v-if="started && completed === course.modules.length" class="tag border-white bg-white text-ink-950">Concluido</span>
        </div>
        <div>
          <span class="block h-px w-12 bg-white/50" />
          <h3 class="mt-5 font-serif leading-snug font-semibold !text-white text-balance" :class="featured ? 'text-2xl sm:text-[1.75rem]' : 'text-xl'">{{ course.title }}</h3>
          <p class="mt-4 text-sm text-white/80">{{ course.issuer }}</p>
        </div>
      </CourseCover>
    </RouterLink>

    <div class="flex flex-col p-7 sm:p-9">
      <p class="leading-7 text-ink-600" :class="featured ? '' : 'line-clamp-3 text-[15px]'">{{ course.description }}</p>

      <dl class="mt-6 grid grid-cols-3 divide-x divide-ink-200 border-y border-ink-200">
        <div class="py-4 pr-4">
          <dd class="font-serif text-3xl font-semibold text-ink-950">{{ course.modules.length }}</dd>
          <dt class="kicker mt-1">{{ course.modules.length === 1 ? 'Módulo' : 'Módulos' }}</dt>
        </div>
        <div class="px-4 py-4">
          <dd class="font-serif text-3xl font-semibold text-ink-950">{{ topics }}</dd>
          <dt class="kicker mt-1">Temas</dt>
        </div>
        <div class="py-4 pl-4">
          <dd class="font-serif text-3xl font-semibold text-ink-950">{{ questions }}</dd>
          <dt class="kicker mt-1">Reactivos</dt>
        </div>
      </dl>

      <ol v-if="featured" class="mt-2 divide-y divide-ink-100">
        <li v-for="m in course.modules" :key="m.id" class="flex items-baseline gap-4 py-3.5">
          <span class="w-8 shrink-0 font-serif text-lg text-ink-400">{{ roman(m.number) }}</span>
          <span class="font-semibold text-ink-900">{{ m.title }}</span>
        </li>
      </ol>

      <div class="mt-auto pt-7">
        <div v-if="started" class="mb-5">
          <div class="flex justify-between text-xs font-semibold text-ink-500"><span class="tracking-wider uppercase">Avance</span><span class="tabular-nums">{{ percent }} %</span></div>
          <div class="mt-2 h-1 bg-ink-100"><div class="h-full bg-ink-900 transition-all duration-700" :style="{ width: `${percent}%` }" /></div>
        </div>
        <div class="flex flex-wrap gap-3">
          <RouterLink :to="next.to" class="btn-primary">{{ next.label }} <ArrowRight :size="16" /></RouterLink>
          <RouterLink :to="{ name: 'course', params: { courseId: course.id } }" class="btn-outline">Ver temario</RouterLink>
        </div>
      </div>
    </div>
  </article>
</template>
