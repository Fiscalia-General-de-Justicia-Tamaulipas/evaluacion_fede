<script setup lang="ts">
import { toRef } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, ChevronRight, Layers, ListChecks, MonitorSmartphone, Scale } from '@lucide/vue';
import type { Course } from '../data/catalog';
import { useCourseProgress } from '../composables/useCourseProgress';
import ProgressRing from './ProgressRing.vue';

const props = defineProps<{ course: Course }>();
const { percent, completed, next } = useCourseProgress(toRef(props, 'course'));
const questions = props.course.modules.reduce((t, m) => t + (m.evaluation.enabled ? m.evaluation.questions : 0), 0);

const tabClass = 'relative -mb-px border-b-2 px-1 pb-3 text-sm font-semibold transition';
</script>

<template>
  <section class="relative isolate overflow-hidden bg-ink-950 text-white">
    <div class="bg-grid absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
    <div class="absolute -top-32 right-0 -z-10 size-[28rem] rounded-full bg-accent-600/30 blur-[110px]" />

    <div class="mx-auto max-w-7xl px-4 pt-6 sm:px-6 md:pt-10">
      <nav class="flex items-center gap-1 text-xs text-white/50" aria-label="Migas de pan">
        <RouterLink to="/" class="hover:text-white">Inicio</RouterLink>
        <ChevronRight :size="14" />
        <RouterLink to="/#cursos" class="hover:text-white">Cursos</RouterLink>
        <ChevronRight :size="14" />
        <span class="truncate text-white/80">{{ course.shortTitle }}</span>
      </nav>

      <div class="mt-6 grid items-end gap-8 pb-8 lg:grid-cols-[minmax(0,1fr)_auto] md:pb-10">
        <div class="min-w-0">
          <span class="chip bg-white/10 text-white/90"><Scale :size="14" class="text-gold-300" /> {{ course.area }}</span>
          <h1 class="mt-4 max-w-4xl text-3xl leading-tight font-extrabold tracking-tight text-balance sm:text-4xl">{{ course.title }}</h1>
          <p class="mt-4 max-w-3xl leading-7 text-white/65">{{ course.description }}</p>
          <ul class="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/70">
            <li class="flex items-center gap-2"><Layers :size="16" class="text-gold-300" /> {{ course.modules.length }} {{ course.modules.length === 1 ? 'módulo' : 'módulos' }}</li>
            <li class="flex items-center gap-2"><ListChecks :size="16" class="text-gold-300" /> {{ questions }} reactivos</li>
            <li class="flex items-center gap-2"><MonitorSmartphone :size="16" class="text-gold-300" /> {{ course.modality }}</li>
          </ul>
        </div>
        <div class="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.05] p-4 backdrop-blur">
          <ProgressRing :value="percent" dark :size="58" />
          <div class="mr-2">
            <p class="text-xs text-white/50">Tu avance</p>
            <p class="text-sm font-semibold">{{ completed }} de {{ course.modules.length }} concluidos</p>
          </div>
          <RouterLink :to="next.to" class="btn-primary w-full whitespace-nowrap sm:w-auto">{{ next.label }} <ArrowRight :size="16" /></RouterLink>
        </div>
      </div>

      <nav class="flex gap-6 border-b border-white/10" aria-label="Secciones del curso">
        <RouterLink
          :to="{ name: 'course', params: { courseId: course.id } }"
          :class="tabClass"
          class="border-transparent text-white/55 hover:text-white"
          exact-active-class="!border-gold-500 !text-white"
        >
          Contenido temático
        </RouterLink>
        <RouterLink
          :to="{ name: 'modules', params: { courseId: course.id } }"
          :class="tabClass"
          class="border-transparent text-white/55 hover:text-white"
          exact-active-class="!border-gold-500 !text-white"
        >
          Módulos
        </RouterLink>
      </nav>
    </div>
  </section>
</template>
