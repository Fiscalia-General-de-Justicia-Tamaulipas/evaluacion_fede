<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, ChevronDown, ClipboardList, PlayCircle } from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { useCourseProgress } from '../composables/useCourseProgress';
import { useVideoDuration } from '../composables/useVideoDuration';
import { useAuth } from '../lib/auth';
import { stateLabel, stateOf, useProgress } from '../lib/progress';
import { formatDuration } from '../lib/format';
import { roman } from '../lib/topics';
import { documentCount, MAX_ATTEMPTS, PASSING_SCORE, topicCount } from '../data/catalog';
import CourseHeader from '../components/CourseHeader.vue';
import SectionHead from '../components/SectionHead.vue';
import ModuleTopics from '../components/ModuleTopics.vue';
import DocumentList from '../components/DocumentList.vue';

const { course } = useCurrentCourse();
const { next } = useCourseProgress(course);
const { isAuthenticated } = useAuth();
const { statusOf } = useProgress();

// El primer módulo abierto; los demás se despliegan a demanda.
const open = ref<Set<string>>(new Set(course.value.modules.slice(0, 1).map((m) => m.id)));
function toggle(id: string) {
  const s = new Set(open.value);
  if (s.has(id)) s.delete(id);
  else s.add(id);
  open.value = s;
}

const durations = Object.fromEntries(course.value.modules.map((m) => [m.id, useVideoDuration(m.video.src)]));
const totalDuration = computed(() => Object.values(durations).reduce((t, d) => t + d.value, 0));
const documents = computed(() => course.value.modules.flatMap((m) => m.documents));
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
          <div v-if="course.speaker" class="mt-8 flex gap-5 border-l-2 border-ink-900 pl-5">
            <div class="min-w-0">
              <p class="kicker">Imparte</p>
              <p class="mt-1 font-serif text-xl font-semibold text-ink-950">{{ course.speaker.name }}</p>
              <p class="mt-1 text-[15px] leading-7 text-ink-600">{{ course.speaker.role }}</p>
            </div>
          </div>
        </section>

        <!-- Temario -->
        <section v-reveal>
          <SectionHead number="02" label="Contenido temático" />
          <p class="mt-4 text-sm text-ink-600">
            Plan de estudios oficial · {{ course.modules.length }} {{ course.modules.length === 1 ? 'módulo' : 'módulos' }} · {{ topicCount(course) }} temas
          </p>

          <div class="mt-6 border-t-2 border-ink-900">
            <article v-for="m in course.modules" :key="m.id" class="border-b border-ink-200">
              <button class="flex w-full items-center gap-4 py-6 text-left sm:gap-5" :aria-expanded="open.has(m.id)" @click="toggle(m.id)">
                <span class="w-10 shrink-0 font-serif text-3xl text-ink-400 sm:w-12">{{ roman(m.number) }}</span>
                <span class="min-w-0 flex-1">
                  <span class="kicker">
                    Módulo {{ m.number }} · {{ m.topics.length }} temas<template v-if="isAuthenticated && statusOf(m.apiId)"> · {{ stateLabel[stateOf(statusOf(m.apiId), true)] }}</template>
                  </span>
                  <span class="mt-1 block font-serif text-xl leading-snug font-semibold text-ink-950 sm:text-2xl">{{ m.title }}</span>
                </span>
                <ChevronDown :size="20" class="shrink-0 text-ink-500 transition" :class="open.has(m.id) ? 'rotate-180' : ''" />
              </button>

              <div v-show="open.has(m.id)" class="pb-8 sm:pl-[68px]">
                <ModuleTopics :topics="m.topics" class="border-t border-ink-100" />

                <div class="mt-6 grid border-t border-l border-ink-200 sm:grid-cols-2">
                  <RouterLink :to="{ name: 'player', params: { courseId: course.id, moduleId: m.id } }" class="flex items-center gap-4 border-r border-b border-ink-200 p-4 transition hover:bg-ink-50">
                    <PlayCircle :size="22" :stroke-width="1.6" class="text-ink-900" />
                    <span class="flex-1">
                      <span class="block text-sm font-semibold text-ink-900">Video del módulo</span>
                      <span class="block text-xs text-ink-500">{{ durations[m.id].value ? formatDuration(durations[m.id].value) : 'Reproducción completa requerida' }}</span>
                    </span>
                    <ArrowRight :size="16" class="text-ink-500" />
                  </RouterLink>
                  <div class="flex items-center gap-4 border-r border-b border-ink-200 p-4">
                    <ClipboardList :size="22" :stroke-width="1.6" class="text-ink-900" />
                    <span class="flex-1">
                      <span class="block text-sm font-semibold text-ink-900">Evaluación</span>
                      <span class="block text-xs text-ink-500">Opción múltiple · mínimo {{ PASSING_SCORE }} / 100</span>
                    </span>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </section>

        <!-- Material de consulta -->
        <section v-if="documents.length" v-reveal>
          <SectionHead number="03" label="Material de consulta" />
          <p class="mt-6 mb-6 leading-7 text-ink-600">Legislación y lecturas de apoyo que acompañan al curso.</p>
          <DocumentList :documents="documents" columns />
        </section>
      </div>

      <!-- Ficha técnica -->
      <aside class="lg:sticky lg:top-28 lg:self-start">
        <div class="card">
          <div class="border-b border-ink-200 bg-ink-900 px-6 py-4">
            <p class="kicker !text-white/85">Ficha técnica</p>
          </div>
          <dl class="divide-y divide-ink-100 px-6 text-sm">
            <div class="flex justify-between gap-4 py-3.5"><dt class="text-ink-600">Módulos</dt><dd class="font-semibold text-ink-950">{{ course.modules.length }}</dd></div>
            <div class="flex justify-between gap-4 py-3.5"><dt class="text-ink-600">Temas</dt><dd class="font-semibold text-ink-950">{{ topicCount(course) }}</dd></div>
            <div v-if="totalDuration" class="flex justify-between gap-4 py-3.5"><dt class="text-ink-600">Duración del video</dt><dd class="font-semibold text-ink-950">{{ formatDuration(totalDuration) }}</dd></div>
            <div class="flex justify-between gap-4 py-3.5"><dt class="text-ink-600">Calificación mínima</dt><dd class="font-semibold text-ink-950">{{ PASSING_SCORE }} / 100</dd></div>
            <div class="flex justify-between gap-4 py-3.5"><dt class="text-ink-600">Intentos por módulo</dt><dd class="font-semibold text-ink-950">{{ MAX_ATTEMPTS }}</dd></div>
            <div v-if="documentCount(course)" class="flex justify-between gap-4 py-3.5"><dt class="text-ink-600">Documentos de consulta</dt><dd class="font-semibold text-ink-950">{{ documentCount(course) }}</dd></div>
            <div class="flex justify-between gap-4 py-3.5"><dt class="text-ink-600">Modalidad</dt><dd class="text-right font-semibold text-ink-950">{{ course.modality }}</dd></div>
            <div class="flex justify-between gap-4 py-3.5"><dt class="text-ink-600">Constancia</dt><dd class="text-right font-semibold text-ink-950">PDF con folio y QR</dd></div>
          </dl>
          <div class="border-t border-ink-200 p-6">
            <RouterLink :to="next.to" class="btn-primary !min-h-12 w-full">{{ next.label }} <ArrowRight :size="16" /></RouterLink>
          </div>
        </div>

        <div class="card mt-6 p-6">
          <p class="kicker">Requisitos de acreditación</p>
          <ol class="mt-4 space-y-3">
            <li v-for="(r, i) in course.requirements" :key="r" class="flex gap-3 text-sm leading-6 text-ink-700">
              <span class="font-serif font-semibold text-ink-500">{{ i + 1 }}.</span> {{ r }}
            </li>
          </ol>
        </div>
      </aside>
    </div>
  </div>
</template>
