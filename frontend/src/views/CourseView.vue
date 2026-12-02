<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, BookMarked, CheckCircle2, ChevronDown, Circle, ClipboardList, Landmark, PlayCircle, ShieldCheck, Smartphone } from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { useCourseProgress } from '../composables/useCourseProgress';
import { useVideoDuration } from '../composables/useVideoDuration';
import { formatDuration } from '../lib/format';
import { moduleKey, statusLabel, useSession } from '../lib/store';
import CourseHeader from '../components/CourseHeader.vue';

const { course } = useCurrentCourse();
const session = useSession();
const { next } = useCourseProgress(course);

// Con un solo módulo, el temario se abre por defecto.
const open = ref<Set<string>>(new Set(course.value.modules.slice(0, 2).map((m) => m.id)));
function toggle(id: string) {
  const s = new Set(open.value);
  if (s.has(id)) s.delete(id);
  else s.add(id);
  open.value = s;
}

const durations = Object.fromEntries(course.value.modules.map((m) => [m.id, useVideoDuration(m.video.src)]));
const totalTopics = computed(() => course.value.modules.reduce((t, m) => t + m.topics.length, 0));
const bases = computed(() => [...new Set(course.value.modules.flatMap((m) => m.topics.map((t) => t.basis).filter(Boolean)))] as string[]);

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

    <div class="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:py-14 lg:grid-cols-[1fr_360px]">
      <div class="min-w-0 space-y-10">
        <!-- Temario -->
        <section>
          <div class="flex items-end justify-between gap-4">
            <div>
              <p class="eyebrow">Temario</p>
              <h2 class="mt-1 text-2xl font-bold text-ink-900">Contenido temático</h2>
            </div>
            <p class="text-sm text-ink-500">{{ course.modules.length }} {{ course.modules.length === 1 ? 'módulo' : 'módulos' }} · {{ totalTopics }} temas</p>
          </div>

          <div class="mt-6 space-y-4">
            <article v-for="m in course.modules" :key="m.id" class="card overflow-hidden">
              <button class="flex w-full items-center gap-4 p-5 text-left sm:p-6" :aria-expanded="open.has(m.id)" @click="toggle(m.id)">
                <span class="grid size-12 shrink-0 place-items-center rounded-xl bg-ink-900 text-lg font-bold text-white">{{ m.number }}</span>
                <span class="min-w-0 flex-1">
                  <span class="block text-xs font-semibold text-ink-500">
                    Módulo {{ m.number }} · {{ statusLabel[session.status(moduleKey(course.id, m.id))] }}
                  </span>
                  <span class="mt-0.5 block font-bold text-ink-900 sm:text-lg">{{ m.title }}</span>
                </span>
                <ChevronDown :size="20" class="shrink-0 text-ink-400 transition" :class="open.has(m.id) ? 'rotate-180' : ''" />
              </button>

              <div v-show="open.has(m.id)" class="border-t border-ink-100">
                <p class="px-5 pt-5 text-sm leading-6 text-ink-600 sm:px-6">{{ m.summary }}</p>
                <ol class="relative mt-4 px-5 pb-2 sm:px-6">
                  <li v-for="(t, i) in m.topics" :key="t.title" class="relative flex gap-4 pb-5">
                    <span class="absolute top-8 bottom-0 left-[15px] w-px bg-ink-200" v-if="i < m.topics.length - 1" />
                    <span class="relative z-10 grid size-8 shrink-0 place-items-center rounded-full border border-ink-200 bg-white text-xs font-bold text-ink-700">
                      {{ i + 1 }}
                    </span>
                    <div class="min-w-0 pt-1">
                      <p class="font-semibold text-ink-900">{{ t.title }}</p>
                      <p class="mt-1 text-sm leading-6 text-ink-500">{{ t.description }}</p>
                      <span v-if="t.basis" class="chip mt-2 bg-ink-100 text-ink-600"><BookMarked :size="12" /> {{ t.basis }}</span>
                    </div>
                  </li>
                </ol>
                <div class="grid gap-px border-t border-ink-100 bg-ink-100 sm:grid-cols-2">
                  <RouterLink :to="{ name: 'player', params: { courseId: course.id, moduleId: m.id } }" class="flex items-center gap-3 bg-white p-4 transition hover:bg-ink-50 sm:px-6">
                    <PlayCircle :size="22" class="text-accent-600" />
                    <span class="flex-1">
                      <span class="block text-sm font-semibold text-ink-900">Video del módulo</span>
                      <span class="block text-xs text-ink-500">{{ durations[m.id].value ? formatDuration(durations[m.id].value) : 'Reproducción completa requerida' }}</span>
                    </span>
                    <CheckCircle2 v-if="session.peek(moduleKey(course.id, m.id)).videoDone" :size="18" class="text-gold-500" />
                    <Circle v-else :size="18" class="text-ink-300" />
                  </RouterLink>
                  <div class="flex items-center gap-3 bg-white p-4 sm:px-6">
                    <ClipboardList :size="22" class="text-accent-600" />
                    <span class="flex-1">
                      <span class="block text-sm font-semibold text-ink-900">Evaluación</span>
                      <span class="block text-xs text-ink-500">{{ m.evaluation.questions }} reactivos de opción múltiple</span>
                    </span>
                    <CheckCircle2 v-if="session.peek(moduleKey(course.id, m.id)).completedAt" :size="18" class="text-gold-500" />
                    <Circle v-else :size="18" class="text-ink-300" />
                  </div>
                </div>
              </div>
            </article>
          </div>
        </section>

        <!-- Fundamento -->
        <section v-if="bases.length">
          <p class="eyebrow">Fundamento</p>
          <h2 class="mt-1 text-2xl font-bold text-ink-900">Marco normativo que se estudia</h2>
          <ul class="mt-6 grid gap-3 sm:grid-cols-2">
            <li v-for="b in bases" :key="b" class="card flex items-start gap-3 p-4">
              <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-gold-100 text-gold-700"><Landmark :size="20" /></span>
              <div>
                <p class="font-semibold text-ink-900">{{ b }}</p>
                <p class="text-sm text-ink-500">{{ legal[b] ?? b }}</p>
              </div>
            </li>
          </ul>
        </section>
      </div>

      <!-- Barra lateral -->
      <aside class="lg:sticky lg:top-24 lg:self-start">
        <div class="card overflow-hidden">
          <div class="border-b border-ink-100 bg-ink-50 p-6">
            <p class="eyebrow">Acreditación</p>
            <p class="mt-1 font-bold text-ink-900">Requisitos para concluir</p>
          </div>
          <ol class="space-y-4 p-6">
            <li v-for="(r, i) in course.requirements" :key="r" class="flex gap-3 text-sm leading-6 text-ink-700">
              <span class="grid size-6 shrink-0 place-items-center rounded-full bg-accent-50 text-xs font-bold text-accent-700">{{ i + 1 }}</span>
              {{ r }}
            </li>
          </ol>
          <div class="space-y-3 border-t border-ink-100 p-6 text-sm text-ink-600">
            <p class="flex items-center gap-2"><ShieldCheck :size="17" class="text-gold-500" /> Emitido por la FEDE Tamaulipas</p>
            <p class="flex items-center gap-2"><Smartphone :size="17" class="text-gold-500" /> Disponible en celular y computadora</p>
          </div>
          <div class="p-6 pt-0">
            <RouterLink :to="next.to" class="btn-primary !min-h-12 w-full">{{ next.label }} <ArrowRight :size="16" /></RouterLink>
          </div>
        </div>
        <p class="mt-4 px-2 text-xs leading-5 text-ink-500">{{ course.issuer }}</p>
      </aside>
    </div>
  </div>
</template>
