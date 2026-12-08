<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { AlertTriangle, ArrowRight, Award, Check, LoaderCircle, Printer, RefreshCw, RotateCcw, X } from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { api, type CurrentEvaluation } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useProgress } from '../lib/progress';
import { useSurvey } from '../lib/survey';
import { roman } from '../lib/topics';
import { MAX_ATTEMPTS, PASSING_SCORE } from '../data/catalog';
import SealMark from '../components/SealMark.vue';

const router = useRouter();
const { course, module } = useCurrentCourse();
const mod = computed(() => module.value!);
const auth = useAuth();
const { refresh, statusOf } = useProgress();
const params = computed(() => ({ courseId: course.value.id, moduleId: mod.value.id }));
const nextModule = computed(() => course.value.modules.find((m) => m.number === mod.value.number + 1));
const status = computed(() => statusOf(mod.value.apiId));
const allPassed = computed(() => course.value.modules.every((m) => statusOf(m.apiId)?.passed));
// Con el curso acreditado, la encuesta de satisfacción va antes de la constancia.
const survey = useSurvey(() => course.value.id);

const phase = ref<'loading' | 'error' | 'ready'>('loading');
const error = ref('');
const result = ref<NonNullable<CurrentEvaluation['evaluation']> | null>(null);

async function load() {
  phase.value = 'loading';
  error.value = '';
  try {
    const [, data] = await Promise.all([refresh(), api.evaluations.current(mod.value.apiId)]);
    const ev = data.has_evaluation ? data.evaluation : null;
    // Sin evaluación concluida no hay resultado que mostrar.
    if (!ev) return void router.replace({ name: 'player', params: params.value });
    if (!ev.completed) return void router.replace({ name: ev.video_completed ? 'exam' : 'player', params: params.value });
    result.value = ev;
    // Si la consulta falla, se ofrece la encuesta; ahí se vuelve a comprobar.
    if (allPassed.value) await survey.load().catch(() => undefined);
    phase.value = 'ready';
  } catch (e) {
    error.value = (e as Error).message;
    phase.value = 'error';
  }
}

const score = computed(() => result.value?.score ?? 0);
const passed = computed(() => !!result.value?.passed || score.value >= PASSING_SCORE);
const attempt = computed(() => result.value?.attempt_number ?? status.value?.attempts ?? 1);
const remaining = computed(() => result.value?.attempts_remaining ?? status.value?.attempts_remaining ?? Math.max(MAX_ATTEMPTS - attempt.value, 0));
const canRetry = computed(() => !passed.value && remaining.value > 0);

onMounted(load);
const print = () => window.print();
</script>

<template>
  <section class="bg-paper px-4 py-10 sm:px-6 sm:py-16 print:bg-white print:p-0">
    <div v-if="phase === 'loading'" class="grid min-h-[50dvh] place-items-center text-sm text-ink-600">
      <span class="flex flex-col items-center gap-3"><LoaderCircle :size="30" class="animate-spin text-ink-900" /> Consultando su resultado…</span>
    </div>

    <div v-else-if="phase === 'error'" class="mx-auto max-w-md py-10 text-center">
      <AlertTriangle :size="34" class="mx-auto text-ink-900" />
      <h1 class="mt-4 text-2xl font-semibold">No se pudo consultar el resultado</h1>
      <p class="mt-2 text-ink-600">{{ error }}</p>
      <button class="btn-primary mt-6" @click="load"><RefreshCw :size="16" /> Reintentar</button>
    </div>

    <template v-else-if="result">
      <div class="mx-auto max-w-3xl text-center print:hidden">
        <span class="mx-auto grid size-14 animate-fade-up place-items-center rounded-full border-2 border-ink-900" :class="passed ? 'bg-ink-900 text-white' : 'text-ink-900'">
          <Check v-if="passed" :size="26" :stroke-width="2.5" />
          <X v-else :size="26" :stroke-width="2.5" />
        </span>
        <p class="kicker mt-6">Resultado de la evaluación</p>
        <h1 class="mt-3 text-3xl font-semibold text-balance sm:text-4xl">
          {{ passed ? `Módulo ${roman(mod.number)} acreditado` : `Módulo ${roman(mod.number)} no acreditado` }}
        </h1>
        <p class="mx-auto mt-3 max-w-lg text-ink-600">
          <template v-if="passed && allPassed && survey.completed.value">Acreditó los {{ course.modules.length }} módulos del curso. Ya puede descargar su constancia.</template>
          <template v-else-if="passed && allPassed">Acreditó los {{ course.modules.length }} módulos del curso. Responda la encuesta de satisfacción para obtener su constancia.</template>
          <template v-else-if="passed && nextModule">El Módulo {{ roman(nextModule.number) }} ya está disponible.</template>
          <template v-else-if="canRetry">Se requieren {{ PASSING_SCORE }} puntos. Le {{ remaining === 1 ? 'queda 1 intento' : `quedan ${remaining} intentos` }}; cada uno requiere ver el video otra vez.</template>
          <template v-else-if="!passed">Utilizó los {{ MAX_ATTEMPTS }} intentos disponibles para este módulo.</template>
        </p>
      </div>

      <!-- Acta de calificación -->
      <article class="relative isolate mx-auto mt-10 max-w-3xl overflow-hidden border border-ink-300 bg-white p-2 shadow-doc print:mt-0 print:shadow-none">
        <div class="relative border border-ink-200 px-6 py-8 sm:px-12 sm:py-12">
          <SealMark class="absolute top-1/2 left-1/2 -z-10 h-[70%] -translate-x-1/2 -translate-y-1/2 opacity-[0.05]" />
          <div class="flex flex-wrap items-center justify-between gap-5 border-b-2 border-ink-900 pb-6">
            <div class="flex items-center gap-5">
              <img src="/logo_fgjtam.png" alt="FGJ Tamaulipas" class="h-10 w-auto sm:h-12" />
              <span class="h-9 w-px bg-ink-200" />
              <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="h-10 w-auto sm:h-12" />
            </div>
            <p class="kicker sm:text-right">Registro de evaluación</p>
          </div>

          <div class="mt-10 grid items-center gap-8 sm:grid-cols-[auto_1fr]">
            <div class="text-center sm:border-r sm:border-ink-200 sm:pr-10">
              <p class="font-serif text-7xl leading-none font-semibold text-ink-950 tabular-nums">{{ score }}</p>
              <p class="mt-2 text-sm font-semibold text-ink-500">de 100 puntos</p>
              <p class="tag mt-4" :class="passed ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-900 text-ink-900'">{{ passed ? 'Acreditado' : 'No acreditado' }}</p>
            </div>
            <div class="min-w-0 text-center sm:text-left">
              <p class="kicker">Participante</p>
              <p class="mt-2 font-serif text-2xl font-semibold text-ink-950 sm:text-3xl">{{ auth.fullName.value }}</p>
              <p class="mt-4 leading-7 text-ink-600">
                Módulo {{ roman(mod.number) }}. <b class="text-ink-900">{{ mod.title }}</b>, del curso <i class="font-serif">{{ course.title }}</i>.
              </p>
            </div>
          </div>

          <!-- Escala: calificación contra el mínimo aprobatorio -->
          <div class="mt-10" aria-hidden="true">
            <div class="relative h-2 bg-ink-100">
              <div class="h-full bg-ink-900 transition-all duration-700" :style="{ width: `${Math.min(score, 100)}%` }" />
              <span class="absolute -top-1.5 h-5 w-[2px] bg-ink-950" :style="{ left: `${PASSING_SCORE}%` }" />
            </div>
            <div class="relative mt-2 h-4 text-[11px] font-semibold text-ink-500">
              <span class="absolute left-0">0</span>
              <span class="absolute -translate-x-1/2" :style="{ left: `${PASSING_SCORE}%` }">Mínimo {{ PASSING_SCORE }}</span>
              <span class="absolute right-0">100</span>
            </div>
          </div>

          <dl class="mt-8 grid grid-cols-2 border-t border-ink-200 sm:grid-cols-3 sm:divide-x sm:divide-ink-200">
            <div class="py-4 sm:px-4 sm:first:pl-0">
              <dt class="kicker">Aciertos</dt>
              <dd class="mt-1 text-sm font-semibold text-ink-950 tabular-nums">{{ result.correct ?? '—' }} de {{ result.total_questions ?? '—' }}</dd>
            </div>
            <div class="py-4 sm:px-4">
              <dt class="kicker">Intento</dt>
              <dd class="mt-1 text-sm font-semibold text-ink-950 tabular-nums">{{ attempt }} de {{ MAX_ATTEMPTS }}</dd>
            </div>
            <div class="col-span-2 py-4 sm:col-span-1 sm:px-4">
              <dt class="kicker">Mejor calificación</dt>
              <dd class="mt-1 text-sm font-semibold text-ink-950 tabular-nums">{{ status?.best_score ?? score }} / 100</dd>
            </div>
          </dl>
        </div>
      </article>

      <div class="mx-auto mt-8 flex max-w-3xl flex-col gap-3 sm:flex-row sm:justify-center print:hidden">
        <RouterLink v-if="passed && allPassed && survey.completed.value" :to="{ name: 'modules', params: { courseId: course.id }, hash: '#constancia' }" class="btn-primary !min-h-12">
          <Award :size="16" /> Obtener constancia
        </RouterLink>
        <RouterLink v-else-if="passed && allPassed" :to="{ name: 'survey', params: { courseId: course.id } }" class="btn-primary !min-h-12">
          Responder encuesta <ArrowRight :size="16" />
        </RouterLink>
        <RouterLink v-else-if="passed && nextModule" :to="{ name: 'player', params: { courseId: course.id, moduleId: nextModule.id } }" class="btn-primary !min-h-12">
          Continuar con el Módulo {{ roman(nextModule.number) }} <ArrowRight :size="16" />
        </RouterLink>
        <RouterLink v-else-if="canRetry" :to="{ name: 'player', params }" class="btn-primary !min-h-12"><RotateCcw :size="16" /> Nuevo intento</RouterLink>
        <RouterLink :to="{ name: 'modules', params: { courseId: course.id } }" :class="passed || canRetry ? 'btn-outline' : 'btn-primary'" class="!min-h-12">Ver módulos</RouterLink>
        <button class="btn-ghost !min-h-12" @click="print"><Printer :size="16" /> Imprimir</button>
      </div>
    </template>
  </section>
</template>
