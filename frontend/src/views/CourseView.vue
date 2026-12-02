<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, Check, ChevronDown, ClipboardList, Minus, PlayCircle } from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { useCourseProgress } from '../composables/useCourseProgress';
import { useVideoDuration } from '../composables/useVideoDuration';
import { formatDuration } from '../lib/format';
import { moduleKey, statusLabel, useSession } from '../lib/store';
import { roman, topicIcons } from '../lib/topics';
import CourseHeader from '../components/CourseHeader.vue';
import SectionHead from '../components/SectionHead.vue';

const { course } = useCurrentCourse();
const session = useSession();
const { next } = useCourseProgress(course);

// Con pocos módulos, el temario se abre por defecto.
const open = ref<Set<string>>(new Set(course.value.modules.slice(0, 2).map((m) => m.id)));
function toggle(id: string) {
  const s = new Set(open.value);
  if (s.has(id)) s.delete(id);
  else s.add(id);
  open.value = s;
}

const durations = Object.fromEntries(course.value.modules.map((m) => [m.id, useVideoDuration(m.video.src)]));
const totalDuration = computed(() => Object.values(durations).reduce((t, d) => t + d.value, 0));
const allTopics = computed(() => course.value.modules.flatMap((m) => m.topics));
const questions = computed(() => course.value.modules.reduce((t, m) => t + (m.evaluation.enabled ? m.evaluation.questions : 0), 0));
const bases = computed(() => [...new Set(allTopics.value.map((t) => t.basis).filter(Boolean))] as string[]);

const legal: Record<string, string> = {
  CPEUM: 'Constitución Política de los Estados Unidos Mexicanos',
  'CPEUM, art. 35': 'Constitución Política de los Estados Unidos Mexicanos, artículo 35',
  LGMDE: 'Ley General en Materia de Delitos Electorales',
  LGIPE: 'Ley General de Instituciones y Procedimientos Electorales',
};
</script>

<template>
  <div>
    <CourseHeader :course="course" />

    <div class="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div class="min-w-0 space-y-16">
        <!-- Presentación -->
        <section v-reveal>
          <SectionHead number="01" label="Presentación" />
          <p class="mt-8 font-serif text-xl leading-9 text-ink-800 sm:text-2xl sm:leading-10">{{ course.description }}</p>
        </section>

        <!-- Temario -->
        <section v-reveal>
          <SectionHead number="02" label="Contenido temático" />
          <p class="mt-4 text-sm text-ink-500">{{ course.modules.length }} {{ course.modules.length === 1 ? 'módulo' : 'módulos' }} · {{ allTopics.length }} temas</p>

          <div class="mt-6 border-t-2 border-ink-900">
            <article v-for="m in course.modules" :key="m.id" class="border-b border-ink-200">
              <button class="flex w-full items-center gap-5 py-6 text-left" :aria-expanded="open.has(m.id)" @click="toggle(m.id)">
                <span class="w-12 shrink-0 font-serif text-3xl text-ink-300">{{ roman(m.number) }}</span>
                <span class="min-w-0 flex-1">
                  <span class="kicker">Módulo {{ m.number }} · {{ statusLabel[session.status(moduleKey(course.id, m.id))] }}</span>
                  <span class="mt-1 block font-serif text-xl font-semibold text-ink-950 sm:text-2xl">{{ m.title }}</span>
                </span>
                <ChevronDown :size="20" class="shrink-0 text-ink-500 transition" :class="open.has(m.id) ? 'rotate-180' : ''" />
              </button>

              <div v-show="open.has(m.id)" class="pb-8 sm:pl-[68px]">
                <p class="leading-7 text-ink-600">{{ m.summary }}</p>
                <ol class="mt-6 border-l border-ink-200">
                  <li v-for="(t, i) in m.topics" :key="t.title" class="relative py-3 pl-6">
                    <span class="absolute top-[22px] -left-[3px] size-[5px] bg-ink-900" />
                    <p class="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold text-ink-900">
                      <span class="font-serif text-ink-400">{{ m.number }}.{{ i + 1 }}</span>
                      <component :is="topicIcons[t.icon]" :size="16" :stroke-width="1.6" class="hidden text-ink-400 sm:block" />
                      {{ t.title }}
                      <span v-if="t.basis" class="tag border-ink-300 text-ink-500">{{ t.basis }}</span>
                    </p>
                    <p class="mt-1 text-[15px] leading-7 text-ink-600">{{ t.description }}</p>
                  </li>
                </ol>

                <div class="mt-6 grid border-t border-l border-ink-200 sm:grid-cols-2">
                  <RouterLink :to="{ name: 'player', params: { courseId: course.id, moduleId: m.id } }" class="flex items-center gap-4 border-r border-b border-ink-200 p-4 transition hover:bg-ink-50">
                    <PlayCircle :size="22" :stroke-width="1.6" class="text-ink-900" />
                    <span class="flex-1">
                      <span class="block text-sm font-semibold text-ink-900">Material audiovisual</span>
                      <span class="block text-xs text-ink-500">{{ durations[m.id].value ? formatDuration(durations[m.id].value) : 'Reproducción íntegra requerida' }}</span>
                    </span>
                    <Check v-if="session.peek(moduleKey(course.id, m.id)).videoDone" :size="18" class="text-ink-900" />
                    <Minus v-else :size="18" class="text-ink-300" />
                  </RouterLink>
                  <div class="flex items-center gap-4 border-r border-b border-ink-200 p-4">
                    <ClipboardList :size="22" :stroke-width="1.6" class="text-ink-900" />
                    <span class="flex-1">
                      <span class="block text-sm font-semibold text-ink-900">Evaluación</span>
                      <span class="block text-xs text-ink-500">{{ m.evaluation.questions }} reactivos de opción múltiple</span>
                    </span>
                    <Check v-if="session.peek(moduleKey(course.id, m.id)).completedAt" :size="18" class="text-ink-900" />
                    <Minus v-else :size="18" class="text-ink-300" />
                  </div>
                </div>
              </div>
            </article>
          </div>
        </section>

        <!-- Fundamento -->
        <section v-if="bases.length" v-reveal>
          <SectionHead number="03" label="Fundamento normativo" />
          <ul class="mt-8 grid border-t border-l border-ink-200 sm:grid-cols-2">
            <li v-for="b in bases" :key="b" class="border-r border-b border-ink-200 p-5">
              <p class="font-serif text-lg font-semibold text-ink-950">{{ b }}</p>
              <p class="mt-1 text-sm text-ink-600">{{ legal[b] ?? b }}</p>
            </li>
          </ul>
        </section>
      </div>

      <!-- Ficha técnica -->
      <aside class="lg:sticky lg:top-28 lg:self-start">
        <div class="card">
          <div class="border-b border-ink-200 bg-ink-900 px-6 py-4">
            <p class="kicker !text-white/70">Ficha técnica</p>
          </div>
          <dl class="divide-y divide-ink-100 px-6 text-sm">
            <div class="flex justify-between gap-4 py-3.5"><dt class="text-ink-500">Módulos</dt><dd class="font-semibold text-ink-950">{{ course.modules.length }}</dd></div>
            <div class="flex justify-between gap-4 py-3.5"><dt class="text-ink-500">Temas</dt><dd class="font-semibold text-ink-950">{{ allTopics.length }}</dd></div>
            <div class="flex justify-between gap-4 py-3.5"><dt class="text-ink-500">Reactivos</dt><dd class="font-semibold text-ink-950">{{ questions }}</dd></div>
            <div v-if="totalDuration" class="flex justify-between gap-4 py-3.5"><dt class="text-ink-500">Duración del video</dt><dd class="font-semibold text-ink-950">{{ formatDuration(totalDuration) }}</dd></div>
            <div class="flex justify-between gap-4 py-3.5"><dt class="text-ink-500">Modalidad</dt><dd class="text-right font-semibold text-ink-950">{{ course.modality }}</dd></div>
            <div class="flex justify-between gap-4 py-3.5"><dt class="text-ink-500">Emite</dt><dd class="text-right font-semibold text-ink-950">FEDE Tamaulipas</dd></div>
          </dl>
          <div class="border-t border-ink-200 p-6">
            <RouterLink :to="next.to" class="btn-primary !min-h-12 w-full">{{ next.label }} <ArrowRight :size="16" /></RouterLink>
          </div>
        </div>

        <div class="card mt-6 p-6">
          <p class="kicker">Requisitos de acreditación</p>
          <ol class="mt-4 space-y-3">
            <li v-for="(r, i) in course.requirements" :key="r" class="flex gap-3 text-sm leading-6 text-ink-700">
              <span class="font-serif font-semibold text-ink-400">{{ i + 1 }}.</span> {{ r }}
            </li>
          </ol>
        </div>
      </aside>
    </div>
  </div>
</template>
