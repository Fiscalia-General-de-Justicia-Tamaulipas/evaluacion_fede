<script setup lang="ts">
import { toRef } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, ChevronRight } from '@lucide/vue';
import { PASSING_SCORE, topicCount, type Course } from '../data/catalog';
import { useCourseProgress } from '../composables/useCourseProgress';
import { useAuth } from '../lib/auth';
import SealMark from './SealMark.vue';

const props = defineProps<{ course: Course }>();
const { percent, completed, next } = useCourseProgress(toRef(props, 'course'));
const { isAuthenticated } = useAuth();

const tab = 'relative flex h-full items-center text-[13px] font-semibold tracking-[0.08em] uppercase transition';
const active = '!text-white after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-white';
</script>

<template>
  <section class="relative isolate overflow-hidden bg-ink-900 text-white">
    <div class="bg-facets absolute inset-0 -z-10" />
    <SealMark class="logo-invert absolute top-1/2 -right-[6%] -z-10 hidden h-[140%] -translate-y-1/2 opacity-[0.06] lg:block" />

    <div class="mx-auto max-w-7xl px-4 pt-8 sm:px-6 md:pt-12">
      <nav class="flex flex-wrap items-center gap-1.5 text-xs tracking-wide text-white/75" aria-label="Migas de pan">
        <RouterLink to="/" class="hover:text-white">Inicio</RouterLink>
        <ChevronRight :size="13" />
        <RouterLink :to="{ name: 'catalog' }" class="hover:text-white">Cursos</RouterLink>
        <ChevronRight :size="13" />
        <span class="text-white">{{ course.shortTitle }}</span>
      </nav>

      <div class="mt-8 grid gap-10 pb-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-end">
        <div class="min-w-0">
          <p class="kicker !text-white/80">{{ course.area }}</p>
          <h1 class="mt-4 max-w-4xl font-serif text-3xl leading-tight font-semibold !text-white text-balance sm:text-4xl lg:text-[2.75rem]">{{ course.title }}</h1>
          <p v-if="course.speaker" class="mt-4 text-white/85">Imparte: <span class="font-semibold text-white">{{ course.speaker.name }}</span></p>
          <dl class="mt-8 flex flex-wrap gap-x-10 gap-y-4">
            <div><dd class="font-serif text-2xl font-semibold">{{ course.modules.length }}</dd><dt class="kicker !text-white/75">{{ course.modules.length === 1 ? 'Módulo' : 'Módulos' }}</dt></div>
            <div><dd class="font-serif text-2xl font-semibold">{{ topicCount(course) }}</dd><dt class="kicker !text-white/75">Temas</dt></div>
            <div><dd class="font-serif text-2xl font-semibold">{{ PASSING_SCORE }}</dd><dt class="kicker !text-white/75">Calificación mínima</dt></div>
            <div><dd class="font-serif text-2xl font-semibold">En línea</dd><dt class="kicker !text-white/75">Modalidad</dt></div>
          </dl>
        </div>

        <div class="border border-white/25 bg-white/[0.08] p-6">
          <template v-if="isAuthenticated">
            <div class="flex justify-between text-xs font-semibold tracking-wider text-white/80 uppercase">
              <span>Su avance</span><span class="tabular-nums">{{ percent }} %</span>
            </div>
            <div class="mt-3 h-1 bg-white/25"><div class="h-full bg-white transition-all duration-700" :style="{ width: `${percent}%` }" /></div>
            <p class="mt-3 text-sm text-white/85">{{ completed }} de {{ course.modules.length }} {{ course.modules.length === 1 ? 'módulo acreditado' : 'módulos acreditados' }}</p>
          </template>
          <template v-else>
            <p class="kicker !text-white/80">Acceso</p>
            <p class="mt-2 text-sm leading-6 text-white/85">Inicie sesión o cree una cuenta para presentar los módulos y obtener su constancia.</p>
          </template>
          <RouterLink :to="next.to" class="btn-light mt-5 w-full">{{ next.label }} <ArrowRight :size="16" /></RouterLink>
        </div>
      </div>

      <nav class="flex h-12 gap-8 border-t border-white/20" aria-label="Secciones del curso">
        <RouterLink :to="{ name: 'course', params: { courseId: course.id } }" :class="tab" class="text-white/75 hover:text-white" :exact-active-class="active">
          <span class="sm:hidden">Temario</span><span class="hidden sm:inline">Contenido temático</span>
        </RouterLink>
        <RouterLink :to="{ name: 'modules', params: { courseId: course.id } }" :class="tab" class="text-white/75 hover:text-white" :exact-active-class="active">Módulos</RouterLink>
      </nav>
    </div>
  </section>
</template>
