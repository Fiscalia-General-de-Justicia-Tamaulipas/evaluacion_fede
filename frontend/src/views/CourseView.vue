<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import {
  ArrowRight,
  BookMarked,
  Building2,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardList,
  Clock,
  Landmark,
  Layers,
  ListChecks,
  MonitorSmartphone,
  PlayCircle,
} from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { useCourseProgress } from '../composables/useCourseProgress';
import { useVideoDuration } from '../composables/useVideoDuration';
import { formatDuration } from '../lib/format';
import { moduleKey, statusLabel, useSession } from '../lib/store';
import { topicIcons, tone } from '../lib/theme';
import CourseHeader from '../components/CourseHeader.vue';
import CourseCover from '../components/CourseCover.vue';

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

    <div class="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div class="min-w-0 space-y-14">
        <!-- Descripción -->
        <section v-reveal>
          <p class="eyebrow"><span class="h-0.5 w-8 bg-primary-500" /> Descripción</p>
          <h2 class="mt-3 text-2xl font-extrabold sm:text-3xl">Acerca de este curso</h2>
          <p class="mt-4 text-lg leading-8 text-ink-600">{{ course.description }}</p>
          <ul class="mt-8 grid gap-4 sm:grid-cols-3">
            <li v-for="(t, i) in allTopics.slice(0, 3)" :key="t.title" class="rounded-3xl p-5" :class="tone(i).soft">
              <span class="grid size-11 place-items-center rounded-2xl" :class="tone(i).icon"><component :is="topicIcons[t.icon]" :size="22" /></span>
              <p class="mt-4 font-extrabold text-navy-900">{{ t.title }}</p>
            </li>
          </ul>
        </section>

        <!-- Temario -->
        <section v-reveal>
          <div class="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p class="eyebrow"><span class="h-0.5 w-8 bg-primary-500" /> Temario</p>
              <h2 class="mt-3 text-2xl font-extrabold sm:text-3xl">Contenido temático</h2>
            </div>
            <p class="rounded-full bg-sand px-4 py-2 text-sm font-bold text-navy-600">
              {{ course.modules.length }} {{ course.modules.length === 1 ? 'módulo' : 'módulos' }} · {{ allTopics.length }} temas
            </p>
          </div>

          <div class="mt-7 space-y-5">
            <article v-for="m in course.modules" :key="m.id" class="card overflow-hidden">
              <button class="flex w-full items-center gap-4 p-5 text-left sm:p-6" :aria-expanded="open.has(m.id)" @click="toggle(m.id)">
                <span class="grid size-14 shrink-0 place-items-center rounded-2xl bg-navy-800 text-xl font-extrabold text-white">{{ m.number }}</span>
                <span class="min-w-0 flex-1">
                  <span class="block text-xs font-extrabold tracking-wider text-coral-500 uppercase">
                    Módulo {{ m.number }} · {{ statusLabel[session.status(moduleKey(course.id, m.id))] }}
                  </span>
                  <span class="mt-1 block text-lg font-extrabold text-navy-900">{{ m.title }}</span>
                </span>
                <span
                  class="grid size-10 shrink-0 place-items-center rounded-full bg-sand text-navy-600 transition"
                  :class="open.has(m.id) ? 'rotate-180 !bg-primary-500 !text-white' : ''"
                >
                  <ChevronDown :size="20" />
                </span>
              </button>

              <div v-show="open.has(m.id)" class="border-t border-navy-50">
                <p class="px-5 pt-5 leading-7 text-ink-600 sm:px-6">{{ m.summary }}</p>
                <ol class="mt-5 space-y-3 px-5 pb-6 sm:px-6">
                  <li v-for="(t, i) in m.topics" :key="t.title" class="flex gap-4 rounded-2xl border-2 border-navy-50 p-4 transition hover:border-navy-100">
                    <span class="grid size-11 shrink-0 place-items-center rounded-xl" :class="tone(i).icon"><component :is="topicIcons[t.icon]" :size="20" /></span>
                    <div class="min-w-0">
                      <p class="font-extrabold text-navy-900"><span class="mr-1 text-navy-300">{{ String(i + 1).padStart(2, '0') }}</span> {{ t.title }}</p>
                      <p class="mt-1 text-[15px] leading-6 text-ink-600">{{ t.description }}</p>
                      <span v-if="t.basis" class="chip mt-2 bg-sand text-navy-600"><BookMarked :size="12" /> {{ t.basis }}</span>
                    </div>
                  </li>
                </ol>
                <div class="grid gap-3 border-t border-navy-50 bg-sand/60 p-4 sm:grid-cols-2 sm:px-6">
                  <RouterLink
                    :to="{ name: 'player', params: { courseId: course.id, moduleId: m.id } }"
                    class="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-soft transition hover:-translate-y-0.5"
                  >
                    <span class="grid size-11 place-items-center rounded-xl bg-coral-500 text-white"><PlayCircle :size="22" /></span>
                    <span class="flex-1">
                      <span class="block font-extrabold text-navy-900">Video del módulo</span>
                      <span class="block text-xs font-semibold text-navy-400">{{ durations[m.id].value ? formatDuration(durations[m.id].value) : 'Reproducción completa' }}</span>
                    </span>
                    <CheckCircle2 v-if="session.peek(moduleKey(course.id, m.id)).videoDone" :size="22" class="text-primary-500" />
                    <Circle v-else :size="22" class="text-navy-100" />
                  </RouterLink>
                  <div class="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-soft">
                    <span class="grid size-11 place-items-center rounded-xl bg-amber-400 text-navy-950"><ClipboardList :size="22" /></span>
                    <span class="flex-1">
                      <span class="block font-extrabold text-navy-900">Evaluación</span>
                      <span class="block text-xs font-semibold text-navy-400">{{ m.evaluation.questions }} reactivos de opción múltiple</span>
                    </span>
                    <CheckCircle2 v-if="session.peek(moduleKey(course.id, m.id)).completedAt" :size="22" class="text-primary-500" />
                    <Circle v-else :size="22" class="text-navy-100" />
                  </div>
                </div>
              </div>
            </article>
          </div>
        </section>

        <!-- Fundamento -->
        <section v-if="bases.length" v-reveal>
          <p class="eyebrow"><span class="h-0.5 w-8 bg-primary-500" /> Fundamento</p>
          <h2 class="mt-3 text-2xl font-extrabold sm:text-3xl">Marco normativo que se estudia</h2>
          <ul class="mt-7 grid gap-4 sm:grid-cols-2">
            <li v-for="(b, i) in bases" :key="b" class="flex items-center gap-4 rounded-3xl p-5" :class="tone(i).soft">
              <span class="grid size-12 shrink-0 place-items-center rounded-2xl" :class="tone(i).icon"><Landmark :size="22" /></span>
              <div>
                <p class="font-extrabold text-navy-900">{{ b }}</p>
                <p class="text-sm text-ink-600">{{ legal[b] ?? b }}</p>
              </div>
            </li>
          </ul>
        </section>
      </div>

      <!-- Ficha del curso -->
      <aside class="lg:sticky lg:top-28 lg:self-start">
        <div class="card overflow-hidden">
          <CourseCover :cover="course.cover" class="aspect-[16/10]" />
          <div class="p-6">
            <p class="text-xs font-extrabold tracking-wider text-coral-500 uppercase">Ficha del curso</p>
            <dl class="mt-3 divide-y divide-navy-50 text-sm">
              <div class="flex items-center gap-3 py-3"><Layers :size="18" class="text-primary-500" /><dt class="text-ink-600">Módulos</dt><dd class="ml-auto font-extrabold text-navy-900">{{ course.modules.length }}</dd></div>
              <div class="flex items-center gap-3 py-3"><BookMarked :size="18" class="text-coral-500" /><dt class="text-ink-600">Temas</dt><dd class="ml-auto font-extrabold text-navy-900">{{ allTopics.length }}</dd></div>
              <div class="flex items-center gap-3 py-3"><ListChecks :size="18" class="text-amber-500" /><dt class="text-ink-600">Reactivos</dt><dd class="ml-auto font-extrabold text-navy-900">{{ questions }}</dd></div>
              <div v-if="totalDuration" class="flex items-center gap-3 py-3"><Clock :size="18" class="text-sky-500" /><dt class="text-ink-600">Video</dt><dd class="ml-auto font-extrabold text-navy-900">{{ formatDuration(totalDuration) }}</dd></div>
              <div class="flex items-center gap-3 py-3"><MonitorSmartphone :size="18" class="text-primary-500" /><dt class="text-ink-600">Modalidad</dt><dd class="ml-auto text-right font-extrabold text-navy-900">{{ course.modality }}</dd></div>
              <div class="flex items-center gap-3 py-3"><Building2 :size="18" class="text-navy-500" /><dt class="text-ink-600">Emite</dt><dd class="ml-auto font-extrabold text-navy-900">FEDE Tamaulipas</dd></div>
            </dl>
            <RouterLink :to="next.to" class="btn-primary mt-5 !min-h-13 w-full text-base">{{ next.label }} <ArrowRight :size="18" /></RouterLink>
          </div>
        </div>

        <div class="mt-6 rounded-3xl bg-navy-800 p-6 text-white">
          <p class="font-extrabold">Requisitos para concluir</p>
          <ol class="mt-4 space-y-3">
            <li v-for="(r, i) in course.requirements" :key="r" class="flex gap-3 text-sm leading-6 text-navy-100">
              <span class="grid size-6 shrink-0 place-items-center rounded-full text-xs font-extrabold" :class="tone(i).icon">{{ i + 1 }}</span>
              {{ r }}
            </li>
          </ol>
        </div>
      </aside>
    </div>
  </div>
</template>
