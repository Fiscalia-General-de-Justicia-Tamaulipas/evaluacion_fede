<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Grid3x3,
  ListChecks,
  LoaderCircle,
  RefreshCw,
  Send,
  Undo2,
  X,
} from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import BallotBoxArt from '../components/art/BallotBoxArt.vue';
import { moduleKey, useSession } from '../lib/store';
import { api, ApiError, type Question } from '../lib/api';

const router = useRouter();
const { course, module } = useCurrentCourse();
const mod = computed(() => module.value!);
const session = useSession();
const progress = session.progress(moduleKey(course.value.id, mod.value.id));

type Phase = 'intro' | 'loading' | 'exam' | 'error';
const phase = ref<Phase>(progress.evaluationId ? 'loading' : 'intro');
const error = ref('');
const questions = ref<Question[]>([]);
const submitting = ref(false);
const confirmOpen = ref(false);
const mapOpen = ref(false);

const total = computed(() => questions.value.length);
const q = computed(() => questions.value[progress.current]);
const answered = computed(() => questions.value.filter((x) => progress.answers[x.id] != null).length);
const unanswered = computed(() => questions.value.map((x, i) => ({ x, i })).filter(({ x }) => progress.answers[x.id] == null));
const isLast = computed(() => progress.current === total.value - 1);
const pctAnswered = computed(() => (total.value ? (answered.value / total.value) * 100 : 0));
const params = computed(() => ({ courseId: course.value.id, moduleId: mod.value.id }));

async function loadQuestions() {
  phase.value = 'loading';
  try {
    questions.value = await api.questions();
    if (progress.current >= questions.value.length) progress.current = 0;
    phase.value = 'exam';
  } catch (e) {
    error.value = (e as Error).message;
    phase.value = 'error';
  }
}

/** Mismo flujo de API que antes; además marca el video como visto para que /finish lo acepte. */
async function start() {
  const participant = session.participant.value;
  if (!participant) return router.push({ name: 'login', query: { next: router.currentRoute.value.fullPath } });
  phase.value = 'loading';
  try {
    const { evaluation_id } = await api.startEvaluation(participant);
    progress.evaluationId = evaluation_id;
    progress.answers = {};
    progress.current = 0;
    await api.markVideoCompleted(evaluation_id);
    await loadQuestions();
  } catch (e) {
    error.value = (e as Error).message;
    phase.value = 'error';
  }
}

function retry() {
  if (progress.evaluationId) loadQuestions();
  else start();
}

function select(optionId: number) {
  if (!q.value) return;
  progress.answers = { ...progress.answers, [q.value.id]: optionId };
}
function go(i: number) {
  if (i < 0 || i >= total.value) return;
  progress.current = i;
  mapOpen.value = false;
}
function nextOrFinish() {
  if (isLast.value) confirmOpen.value = true;
  else go(progress.current + 1);
}

async function finish() {
  if (!progress.evaluationId || answered.value !== total.value) return;
  submitting.value = true;
  error.value = '';
  const payload = questions.value.map((x) => ({ question_id: x.id, option_id: progress.answers[x.id] }));
  try {
    // Idempotente: garantiza que el backend tenga el video como visto aunque
    // la llamada al iniciar haya fallado.
    await api.markVideoCompleted(progress.evaluationId);
    await api.finish(progress.evaluationId, payload);
    progress.completedAt = new Date().toISOString();
    router.replace({ name: 'result', params: params.value });
  } catch (e) {
    const err = e as ApiError;
    if (err.status === 409) {
      // El servidor ya la tiene registrada.
      progress.completedAt = new Date().toISOString();
      router.replace({ name: 'result', params: params.value });
      return;
    }
    if (err.status === 404) {
      progress.evaluationId = null;
      progress.answers = {};
      confirmOpen.value = false;
      phase.value = 'intro';
    }
    error.value = err.message;
  } finally {
    submitting.value = false;
  }
}

// Colores de las letras de opción (A, B, C, D…).
const letterTones = ['bg-primary-500 text-white', 'bg-coral-500 text-white', 'bg-amber-400 text-navy-950', 'bg-sky-500 text-white', 'bg-navy-600 text-white'];

function onKey(e: KeyboardEvent) {
  if (phase.value !== 'exam' || confirmOpen.value || !q.value) return;
  if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  const byLetter = q.value.options.find((o) => o.letter.toLowerCase() === k);
  const byNumber = /^[1-9]$/.test(k) ? q.value.options[Number(k) - 1] : undefined;
  const option = byLetter ?? byNumber;
  if (option) return select(option.id);
  if (e.key === 'ArrowRight' && progress.answers[q.value.id] != null) nextOrFinish();
  if (e.key === 'ArrowLeft') go(progress.current - 1);
}

onMounted(() => {
  window.addEventListener('keydown', onKey);
  if (progress.evaluationId) loadQuestions();
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <div class="min-h-[calc(100dvh-4rem)] bg-sand">
    <!-- INTRO -->
    <section v-if="phase === 'intro'" class="mx-auto max-w-3xl px-4 py-8 sm:py-14">
      <div class="animate-fade-up overflow-hidden rounded-[2rem] bg-white shadow-lift">
        <div class="relative isolate grid items-end gap-4 overflow-hidden bg-primary-500 px-6 pt-8 text-white sm:grid-cols-[1fr_200px] sm:px-10">
          <div class="absolute -top-16 -left-16 -z-10 size-60 rounded-full bg-primary-400" />
          <div class="bg-dots absolute top-4 right-4 -z-10 size-24 text-white/30" />
          <div class="pb-8">
            <span class="chip bg-white/20 text-white"><ClipboardCheck :size="14" /> Evaluación · Módulo {{ mod.number }}</span>
            <h1 class="mt-4 text-2xl leading-tight font-extrabold !text-white sm:text-3xl">{{ mod.title }}</h1>
          </div>
          <BallotBoxArt compact class="hidden w-full translate-y-3 sm:block" />
        </div>
        <div class="p-6 sm:p-10">
          <div class="flex items-center gap-3 rounded-3xl bg-sand p-4">
            <span class="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 font-extrabold text-white">{{ session.initials.value }}</span>
            <div class="min-w-0">
              <p class="text-xs font-bold text-navy-400">Se registrará a nombre de</p>
              <p class="truncate font-extrabold text-navy-900">{{ session.fullName.value }}</p>
            </div>
            <RouterLink :to="{ name: 'login' }" class="ml-auto shrink-0 text-xs font-bold text-coral-600 hover:underline">¿No eres tú?</RouterLink>
          </div>
          <h2 class="mt-8 text-lg font-extrabold">Antes de comenzar</h2>
          <ul class="mt-4 grid gap-3 sm:grid-cols-3">
            <li class="rounded-3xl bg-primary-50 p-4 text-sm leading-6 text-navy-800">
              <span class="grid size-10 place-items-center rounded-xl bg-primary-500 text-white"><ListChecks :size="20" /></span>
              <p class="mt-3"><b>{{ mod.evaluation.questions }} reactivos</b> de opción múltiple, uno por pantalla.</p>
            </li>
            <li class="rounded-3xl bg-coral-50 p-4 text-sm leading-6 text-navy-800">
              <span class="grid size-10 place-items-center rounded-xl bg-coral-500 text-white"><Undo2 :size="20" /></span>
              <p class="mt-3"><b>Puedes regresar</b> y cambiar tus respuestas antes de enviar.</p>
            </li>
            <li class="rounded-3xl bg-amber-50 p-4 text-sm leading-6 text-navy-800">
              <span class="grid size-10 place-items-center rounded-xl bg-amber-400 text-navy-950"><Send :size="20" /></span>
              <p class="mt-3"><b>Un solo envío</b>, al responder todas las preguntas.</p>
            </li>
          </ul>
          <p v-if="error" class="mt-6 flex gap-2 rounded-2xl bg-coral-50 p-3 text-sm font-semibold text-coral-700"><AlertTriangle :size="16" class="mt-0.5 shrink-0" /> {{ error }}</p>
          <div class="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <RouterLink :to="{ name: 'player', params }" class="btn-ghost">Volver al video</RouterLink>
            <button class="btn-primary !min-h-14 !px-8 text-base" @click="start">Comenzar evaluación <ArrowRight :size="18" /></button>
          </div>
        </div>
      </div>
    </section>

    <!-- CARGANDO / ERROR -->
    <section v-else-if="phase === 'loading'" class="grid min-h-[60dvh] place-items-center text-navy-400">
      <div class="flex flex-col items-center gap-3 font-semibold"><LoaderCircle :size="40" class="animate-spin text-primary-500" /> Preparando evaluación…</div>
    </section>
    <section v-else-if="phase === 'error'" class="mx-auto max-w-md px-4 py-16 text-center">
      <span class="mx-auto grid size-16 place-items-center rounded-3xl bg-coral-100 text-coral-600"><AlertTriangle :size="32" /></span>
      <h1 class="mt-5 text-xl font-extrabold">No se pudo cargar la evaluación</h1>
      <p class="mt-2 text-ink-600">{{ error }}</p>
      <button class="btn-primary mt-6" @click="retry"><RefreshCw :size="16" /> Reintentar</button>
    </section>

    <!-- EXAMEN -->
    <template v-else-if="q">
      <div class="sticky top-16 z-30 border-b border-navy-100 bg-white/95 backdrop-blur md:top-20">
        <div class="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
          <span class="hidden size-10 shrink-0 place-items-center rounded-xl bg-amber-400 text-navy-950 sm:grid"><ClipboardCheck :size="20" /></span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-xs font-bold text-navy-500">Módulo {{ mod.number }} · {{ mod.title }}</p>
            <div class="mt-2 h-2 overflow-hidden rounded-full bg-navy-50">
              <div class="h-full rounded-full bg-gradient-to-r from-primary-400 to-primary-600 transition-all duration-500" :style="{ width: `${pctAnswered}%` }" />
            </div>
          </div>
          <p class="shrink-0 rounded-full bg-primary-50 px-3 py-1 text-sm font-extrabold text-primary-700 tabular-nums">{{ answered }}/{{ total }}</p>
        </div>
      </div>

      <div class="mx-auto grid max-w-6xl gap-6 px-4 pt-6 pb-32 sm:px-6 md:pt-10 lg:grid-cols-[minmax(0,1fr)_290px] lg:pb-16">
        <section class="min-w-0">
          <Transition name="slide" mode="out-in">
            <div :key="q.id" class="relative overflow-hidden rounded-[2rem] bg-white p-5 shadow-soft sm:p-8 md:p-10">
              <div class="bg-dots absolute -top-2 -right-2 size-24 text-navy-100" />
              <span class="chip relative bg-navy-800 text-white">Pregunta {{ progress.current + 1 }} de {{ total }}</span>
              <h1 class="relative mt-5 text-lg leading-8 font-extrabold sm:text-xl md:text-2xl md:leading-10">{{ q.text }}</h1>
              <div class="relative mt-8 space-y-3" role="radiogroup" :aria-label="`Opciones de la pregunta ${q.number}`">
                <button
                  v-for="(o, i) in q.options"
                  :key="o.id"
                  role="radio"
                  :aria-checked="progress.answers[q.id] === o.id"
                  class="flex w-full items-center gap-4 rounded-2xl border-2 p-3 pr-4 text-left transition active:scale-[0.99] sm:p-4"
                  :class="
                    progress.answers[q.id] === o.id
                      ? 'border-primary-500 bg-primary-50 shadow-lg shadow-primary-500/10'
                      : 'border-navy-50 bg-white hover:border-navy-100 hover:bg-sand'
                  "
                  @click="select(o.id)"
                >
                  <span class="grid size-11 shrink-0 place-items-center rounded-xl text-base font-extrabold uppercase transition" :class="progress.answers[q.id] === o.id ? 'bg-primary-500 text-white' : letterTones[i % letterTones.length]">
                    <Check v-if="progress.answers[q.id] === o.id" :size="20" :stroke-width="3" />
                    <template v-else>{{ o.letter }}</template>
                  </span>
                  <span class="text-[15px] leading-6 font-semibold text-navy-800 md:text-base">{{ o.text }}</span>
                </button>
              </div>
              <p class="relative mt-6 hidden text-xs font-semibold text-navy-300 md:block">
                Atajos: <kbd class="rounded border border-navy-100 px-1 font-mono">A</kbd>–<kbd class="rounded border border-navy-100 px-1 font-mono">D</kbd> para elegir,
                <kbd class="rounded border border-navy-100 px-1 font-mono">←</kbd> <kbd class="rounded border border-navy-100 px-1 font-mono">→</kbd> para navegar.
              </p>
            </div>
          </Transition>

          <div class="mt-6 hidden items-center justify-between md:flex">
            <button class="btn-outline" :disabled="progress.current === 0" @click="go(progress.current - 1)"><ArrowLeft :size="16" /> Anterior</button>
            <button class="btn-primary !min-h-12 !px-7" :disabled="progress.answers[q.id] == null" @click="nextOrFinish">
              {{ isLast ? 'Revisar y enviar' : 'Siguiente' }} <ArrowRight :size="16" />
            </button>
          </div>
        </section>

        <aside class="hidden lg:sticky lg:top-48 lg:block lg:self-start">
          <div class="card p-5">
            <p class="font-extrabold text-navy-900">Mapa de preguntas</p>
            <div class="mt-4 grid grid-cols-5 gap-2">
              <button
                v-for="(item, i) in questions"
                :key="item.id"
                class="aspect-square rounded-xl text-sm font-extrabold transition"
                :class="
                  i === progress.current
                    ? 'bg-navy-800 text-white ring-2 ring-navy-800 ring-offset-2'
                    : progress.answers[item.id] != null
                      ? 'bg-primary-500 text-white hover:bg-primary-600'
                      : 'bg-sand text-navy-400 hover:bg-navy-50'
                "
                :aria-label="`Ir a la pregunta ${i + 1}`"
                @click="go(i)"
              >
                {{ i + 1 }}
              </button>
            </div>
            <div class="mt-4 flex gap-4 text-xs font-semibold text-navy-400">
              <span class="flex items-center gap-1.5"><span class="size-3 rounded bg-primary-500" /> Contestada</span>
              <span class="flex items-center gap-1.5"><span class="size-3 rounded bg-sand ring-1 ring-navy-100" /> Pendiente</span>
            </div>
            <button class="btn-coral mt-5 w-full" :disabled="answered !== total" @click="confirmOpen = true"><Send :size="16" /> Enviar evaluación</button>
          </div>
        </aside>
      </div>

      <!-- Barra inferior (móvil) -->
      <div class="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-navy-100 bg-white/95 px-4 pt-3 shadow-[0_-8px_24px_-12px_rgb(26_35_71/0.15)] backdrop-blur md:hidden">
        <div class="flex items-center gap-2">
          <button class="btn-outline !px-3" :disabled="progress.current === 0" aria-label="Anterior" @click="go(progress.current - 1)"><ArrowLeft :size="18" /></button>
          <button class="btn-outline !px-3" aria-label="Mapa de preguntas" @click="mapOpen = true"><Grid3x3 :size="18" /></button>
          <button class="btn-primary flex-1" :disabled="progress.answers[q.id] == null" @click="nextOrFinish">
            {{ isLast ? 'Revisar y enviar' : 'Siguiente' }} <ArrowRight :size="16" />
          </button>
        </div>
      </div>

      <!-- Hoja del mapa (móvil) y diálogo de confirmación -->
      <Transition name="page">
        <div v-if="mapOpen || confirmOpen" class="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/50 backdrop-blur-sm sm:items-center sm:p-4" @click.self="mapOpen = confirmOpen = false">
          <div v-if="mapOpen" class="pb-safe w-full rounded-t-[2rem] bg-white p-6">
            <div class="flex items-center justify-between">
              <p class="font-extrabold text-navy-900">Mapa de preguntas</p>
              <button class="grid size-9 place-items-center rounded-full bg-sand" aria-label="Cerrar" @click="mapOpen = false"><X :size="18" /></button>
            </div>
            <div class="mt-4 grid grid-cols-5 gap-2.5">
              <button
                v-for="(item, i) in questions"
                :key="item.id"
                class="aspect-square rounded-2xl text-base font-extrabold"
                :class="i === progress.current ? 'bg-navy-800 text-white' : progress.answers[item.id] != null ? 'bg-primary-500 text-white' : 'bg-sand text-navy-400'"
                @click="go(i)"
              >
                {{ i + 1 }}
              </button>
            </div>
            <p class="mt-4 text-sm font-semibold text-navy-400">{{ answered }} de {{ total }} contestadas</p>
          </div>

          <div v-else role="dialog" aria-modal="true" aria-labelledby="confirm-title" class="pb-safe w-full max-w-md rounded-t-[2rem] bg-white p-6 sm:rounded-[2rem] sm:p-8">
            <span class="grid size-14 place-items-center rounded-2xl" :class="unanswered.length ? 'bg-coral-100 text-coral-600' : 'bg-primary-100 text-primary-600'">
              <AlertTriangle v-if="unanswered.length" :size="26" />
              <CheckCircle2 v-else :size="26" />
            </span>
            <h2 id="confirm-title" class="mt-4 text-xl font-extrabold">
              {{ unanswered.length ? 'Faltan preguntas por contestar' : '¿Enviar tu evaluación?' }}
            </h2>
            <p class="mt-2 leading-7 text-ink-600">
              <template v-if="unanswered.length">Responde todas las preguntas para poder enviar.</template>
              <template v-else>Contestaste las {{ total }} preguntas. Una vez enviada, ya no podrás modificar tus respuestas.</template>
            </p>
            <div v-if="unanswered.length" class="mt-4 flex flex-wrap gap-2">
              <button v-for="u in unanswered" :key="u.x.id" class="btn-outline !min-h-9 !px-3" @click="go(u.i); confirmOpen = false">Pregunta {{ u.i + 1 }}</button>
            </div>
            <p v-if="error" class="mt-4 flex gap-2 rounded-2xl bg-coral-50 p-3 text-sm font-semibold text-coral-700"><AlertTriangle :size="16" class="mt-0.5 shrink-0" /> {{ error }}</p>
            <div class="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button class="btn-ghost" @click="confirmOpen = false">Seguir revisando</button>
              <button v-if="!unanswered.length" class="btn-primary !min-h-12" :disabled="submitting" @click="finish">
                <LoaderCircle v-if="submitting" :size="16" class="animate-spin" />
                {{ submitting ? 'Enviando…' : 'Enviar evaluación' }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </template>
  </div>
</template>
