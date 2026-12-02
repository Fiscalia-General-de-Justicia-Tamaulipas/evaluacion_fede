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
  <div class="min-h-[calc(100dvh-4rem)] bg-ink-50">
    <!-- INTRO -->
    <section v-if="phase === 'intro'" class="mx-auto max-w-2xl px-4 py-8 sm:py-14">
      <div class="card animate-fade-up overflow-hidden">
        <div class="relative isolate overflow-hidden bg-ink-950 px-6 py-10 text-white sm:px-10">
          <div class="bg-grid absolute inset-0 -z-10" />
          <div class="absolute -top-20 -right-20 -z-10 size-72 rounded-full bg-accent-600/40 blur-3xl" />
          <span class="grid size-14 place-items-center rounded-2xl bg-white/10"><ClipboardCheck :size="28" class="text-gold-300" /></span>
          <p class="mt-6 text-xs font-semibold tracking-[0.2em] text-gold-300 uppercase">Evaluación · Módulo {{ mod.number }}</p>
          <h1 class="mt-2 text-2xl font-bold sm:text-3xl">{{ mod.title }}</h1>
        </div>
        <div class="p-6 sm:p-10">
          <div class="flex items-center gap-3 rounded-xl bg-ink-50 p-4">
            <span class="grid size-10 place-items-center rounded-full bg-ink-900 text-sm font-bold text-white">{{ session.initials.value }}</span>
            <div class="min-w-0">
              <p class="text-xs text-ink-500">Se registrará a nombre de</p>
              <p class="truncate font-semibold text-ink-900">{{ session.fullName.value }}</p>
            </div>
            <RouterLink :to="{ name: 'login' }" class="ml-auto text-xs font-semibold text-accent-700 hover:underline">¿No eres tú?</RouterLink>
          </div>
          <h2 class="mt-8 font-bold text-ink-900">Antes de comenzar</h2>
          <ul class="mt-4 space-y-3 text-sm leading-6 text-ink-600">
            <li class="flex gap-3"><ListChecks :size="18" class="mt-0.5 shrink-0 text-accent-600" /> {{ mod.evaluation.questions }} reactivos de opción múltiple, una pregunta por pantalla.</li>
            <li class="flex gap-3"><Undo2 :size="18" class="mt-0.5 shrink-0 text-accent-600" /> Puedes regresar y cambiar tus respuestas antes de enviar.</li>
            <li class="flex gap-3"><Send :size="18" class="mt-0.5 shrink-0 text-accent-600" /> Se envía una sola vez, al responder todas las preguntas.</li>
          </ul>
          <p v-if="error" class="mt-6 flex gap-2 rounded-xl bg-accent-50 p-3 text-sm text-accent-800"><AlertTriangle :size="16" class="mt-0.5 shrink-0" /> {{ error }}</p>
          <div class="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <RouterLink :to="{ name: 'player', params }" class="btn-ghost">Volver al video</RouterLink>
            <button class="btn-primary !min-h-12 !px-6" @click="start">Comenzar evaluación <ArrowRight :size="18" /></button>
          </div>
        </div>
      </div>
    </section>

    <!-- CARGANDO / ERROR -->
    <section v-else-if="phase === 'loading'" class="grid min-h-[60dvh] place-items-center text-ink-500">
      <div class="flex flex-col items-center gap-3"><LoaderCircle :size="36" class="animate-spin" /> Preparando evaluación…</div>
    </section>
    <section v-else-if="phase === 'error'" class="mx-auto max-w-md px-4 py-16 text-center">
      <AlertTriangle :size="40" class="mx-auto text-accent-600" />
      <h1 class="mt-4 text-xl font-bold text-ink-900">No se pudo cargar la evaluación</h1>
      <p class="mt-2 text-sm text-ink-500">{{ error }}</p>
      <button class="btn-primary mt-6" @click="retry"><RefreshCw :size="16" /> Reintentar</button>
    </section>

    <!-- EXAMEN -->
    <template v-else-if="q">
      <div class="sticky top-16 z-30 border-b border-ink-200 bg-white/95 backdrop-blur md:top-[72px]">
        <div class="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
          <div class="min-w-0 flex-1">
            <p class="truncate text-xs font-semibold text-ink-500">Módulo {{ mod.number }} · {{ mod.title }}</p>
            <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-100">
              <div class="h-full rounded-full bg-accent-600 transition-all duration-500" :style="{ width: `${pctAnswered}%` }" />
            </div>
          </div>
          <p class="shrink-0 text-sm font-bold text-ink-900 tabular-nums">{{ answered }}/{{ total }}</p>
        </div>
      </div>

      <div class="mx-auto grid max-w-6xl gap-6 px-4 pt-6 pb-32 sm:px-6 md:pt-10 lg:grid-cols-[1fr_280px] lg:pb-16">
        <section class="min-w-0">
          <Transition name="slide" mode="out-in">
            <div :key="q.id" class="card p-5 sm:p-8 md:p-10">
              <p class="eyebrow">Pregunta {{ progress.current + 1 }} de {{ total }}</p>
              <h1 class="mt-3 text-lg leading-8 font-semibold text-ink-900 sm:text-xl md:text-2xl md:leading-9">{{ q.text }}</h1>
              <div class="mt-7 space-y-3" role="radiogroup" :aria-label="`Opciones de la pregunta ${q.number}`">
                <button
                  v-for="o in q.options"
                  :key="o.id"
                  role="radio"
                  :aria-checked="progress.answers[q.id] === o.id"
                  class="flex w-full items-start gap-4 rounded-2xl border-2 p-4 text-left transition active:scale-[0.99]"
                  :class="
                    progress.answers[q.id] === o.id
                      ? 'border-accent-600 bg-accent-50/70'
                      : 'border-ink-200 bg-white hover:border-ink-300 hover:bg-ink-50'
                  "
                  @click="select(o.id)"
                >
                  <span
                    class="grid size-9 shrink-0 place-items-center rounded-xl text-sm font-bold uppercase transition"
                    :class="progress.answers[q.id] === o.id ? 'bg-accent-600 text-white' : 'bg-ink-100 text-ink-600'"
                  >
                    <Check v-if="progress.answers[q.id] === o.id" :size="18" :stroke-width="3" />
                    <template v-else>{{ o.letter }}</template>
                  </span>
                  <span class="pt-1.5 text-[15px] leading-6 text-ink-800 md:text-base">{{ o.text }}</span>
                </button>
              </div>
              <p class="mt-6 hidden text-xs text-ink-400 md:block">
                Atajos: <kbd class="rounded border border-ink-200 px-1 font-mono">A</kbd>–<kbd class="rounded border border-ink-200 px-1 font-mono">D</kbd> para elegir,
                <kbd class="rounded border border-ink-200 px-1 font-mono">←</kbd> <kbd class="rounded border border-ink-200 px-1 font-mono">→</kbd> para navegar.
              </p>
            </div>
          </Transition>

          <!-- Navegación de escritorio -->
          <div class="mt-6 hidden items-center justify-between md:flex">
            <button class="btn-outline" :disabled="progress.current === 0" @click="go(progress.current - 1)"><ArrowLeft :size="16" /> Anterior</button>
            <button class="btn-primary" :disabled="progress.answers[q.id] == null" @click="nextOrFinish">
              {{ isLast ? 'Revisar y enviar' : 'Siguiente' }} <ArrowRight :size="16" />
            </button>
          </div>
        </section>

        <!-- Mapa de preguntas (escritorio) -->
        <aside class="hidden lg:sticky lg:top-44 lg:block lg:self-start">
          <div class="card p-5">
            <p class="text-sm font-bold text-ink-900">Mapa de preguntas</p>
            <div class="mt-4 grid grid-cols-5 gap-2">
              <button
                v-for="(item, i) in questions"
                :key="item.id"
                class="aspect-square rounded-lg text-sm font-semibold transition"
                :class="
                  i === progress.current
                    ? 'bg-ink-900 text-white ring-2 ring-ink-900 ring-offset-2'
                    : progress.answers[item.id] != null
                      ? 'bg-accent-100 text-accent-800 hover:bg-accent-200'
                      : 'bg-ink-100 text-ink-500 hover:bg-ink-200'
                "
                :aria-label="`Ir a la pregunta ${i + 1}`"
                @click="go(i)"
              >
                {{ i + 1 }}
              </button>
            </div>
            <div class="mt-4 flex gap-4 text-xs text-ink-500">
              <span class="flex items-center gap-1.5"><span class="size-3 rounded bg-accent-100" /> Contestada</span>
              <span class="flex items-center gap-1.5"><span class="size-3 rounded bg-ink-100" /> Pendiente</span>
            </div>
            <button class="btn-dark mt-5 w-full" :disabled="answered !== total" @click="confirmOpen = true"><Send :size="16" /> Enviar evaluación</button>
          </div>
        </aside>
      </div>

      <!-- Barra inferior (móvil) -->
      <div class="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-white/95 px-4 pt-3 backdrop-blur md:hidden">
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
        <div v-if="mapOpen || confirmOpen" class="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/50 backdrop-blur-sm sm:items-center sm:p-4" @click.self="mapOpen = confirmOpen = false">
          <div v-if="mapOpen" class="pb-safe w-full rounded-t-3xl bg-white p-6">
            <div class="flex items-center justify-between">
              <p class="font-bold text-ink-900">Mapa de preguntas</p>
              <button class="grid size-9 place-items-center rounded-full hover:bg-ink-100" aria-label="Cerrar" @click="mapOpen = false"><X :size="18" /></button>
            </div>
            <div class="mt-4 grid grid-cols-5 gap-2.5">
              <button
                v-for="(item, i) in questions"
                :key="item.id"
                class="aspect-square rounded-xl text-base font-semibold"
                :class="i === progress.current ? 'bg-ink-900 text-white' : progress.answers[item.id] != null ? 'bg-accent-100 text-accent-800' : 'bg-ink-100 text-ink-500'"
                @click="go(i)"
              >
                {{ i + 1 }}
              </button>
            </div>
            <p class="mt-4 text-sm text-ink-500">{{ answered }} de {{ total }} contestadas</p>
          </div>

          <div v-else role="dialog" aria-modal="true" aria-labelledby="confirm-title" class="pb-safe w-full max-w-md rounded-t-3xl bg-white p-6 sm:rounded-3xl sm:p-8">
            <span class="grid size-12 place-items-center rounded-2xl" :class="unanswered.length ? 'bg-accent-50 text-accent-700' : 'bg-gold-100 text-gold-700'">
              <AlertTriangle v-if="unanswered.length" :size="24" />
              <CheckCircle2 v-else :size="24" />
            </span>
            <h2 id="confirm-title" class="mt-4 text-xl font-bold text-ink-900">
              {{ unanswered.length ? 'Faltan preguntas por contestar' : '¿Enviar tu evaluación?' }}
            </h2>
            <p class="mt-2 text-sm leading-6 text-ink-500">
              <template v-if="unanswered.length">Responde todas las preguntas para poder enviar.</template>
              <template v-else>Contestaste las {{ total }} preguntas. Una vez enviada, ya no podrás modificar tus respuestas.</template>
            </p>
            <div v-if="unanswered.length" class="mt-4 flex flex-wrap gap-2">
              <button v-for="u in unanswered" :key="u.x.id" class="btn-outline !min-h-9 !px-3" @click="go(u.i); confirmOpen = false">Pregunta {{ u.i + 1 }}</button>
            </div>
            <p v-if="error" class="mt-4 flex gap-2 rounded-xl bg-accent-50 p-3 text-sm text-accent-800"><AlertTriangle :size="16" class="mt-0.5 shrink-0" /> {{ error }}</p>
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
