<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Grid3x3,
  LoaderCircle,
  RefreshCw,
  Send,
  X,
} from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { roman } from '../lib/topics';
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
  <div class="min-h-[calc(100dvh-4rem)] bg-paper">
    <!-- INSTRUCCIONES -->
    <section v-if="phase === 'intro'" class="mx-auto max-w-3xl px-4 py-10 sm:py-16">
      <div class="animate-fade-up border border-ink-200 bg-white shadow-doc">
        <div class="relative isolate overflow-hidden bg-ink-900 px-7 py-9 text-white sm:px-10">
          <div class="bg-facets absolute inset-0 -z-10" />
          <p class="kicker !text-white/75">Evaluación · Módulo {{ roman(mod.number) }}</p>
          <h1 class="mt-4 font-serif text-2xl leading-tight font-semibold !text-white sm:text-3xl">{{ mod.title }}</h1>
        </div>
        <div class="p-7 sm:p-10">
          <div class="flex flex-wrap items-baseline justify-between gap-3 border-b border-ink-200 pb-5">
            <div class="min-w-0">
              <p class="kicker">Se registrará a nombre de</p>
              <p class="mt-1 font-serif text-xl font-semibold text-ink-950">{{ session.fullName.value }}</p>
            </div>
            <RouterLink :to="{ name: 'login' }" class="text-xs font-semibold text-ink-600 underline underline-offset-4 hover:text-ink-950">Cambiar participante</RouterLink>
          </div>
          <p class="kicker mt-8">Instrucciones</p>
          <ol class="mt-4 space-y-4">
            <li class="flex gap-4"><span class="font-serif text-lg text-ink-400">I.</span><p class="leading-7 text-ink-700">La evaluación consta de <b>{{ mod.evaluation.questions }} reactivos</b> de opción múltiple, presentados uno por pantalla.</p></li>
            <li class="flex gap-4"><span class="font-serif text-lg text-ink-400">II.</span><p class="leading-7 text-ink-700">Puede regresar a preguntas anteriores y modificar sus respuestas antes del envío.</p></li>
            <li class="flex gap-4"><span class="font-serif text-lg text-ink-400">III.</span><p class="leading-7 text-ink-700">El envío es único y requiere que todas las preguntas estén contestadas.</p></li>
          </ol>
          <p v-if="error" class="mt-6 flex gap-2 border-l-2 border-ink-900 bg-ink-50 px-4 py-3 text-sm font-semibold text-ink-900"><AlertTriangle :size="16" class="mt-0.5 shrink-0" /> {{ error }}</p>
          <div class="mt-10 flex flex-col-reverse gap-3 border-t border-ink-200 pt-6 sm:flex-row sm:justify-end">
            <RouterLink :to="{ name: 'player', params }" class="btn-ghost">Volver al video</RouterLink>
            <button class="btn-primary !min-h-12 !px-7" @click="start">Iniciar evaluación <ArrowRight :size="16" /></button>
          </div>
        </div>
      </div>
    </section>

    <!-- CARGANDO / ERROR -->
    <section v-else-if="phase === 'loading'" class="grid min-h-[60dvh] place-items-center text-ink-500">
      <div class="flex flex-col items-center gap-3 text-sm"><LoaderCircle :size="32" class="animate-spin text-ink-900" /> Preparando evaluación…</div>
    </section>
    <section v-else-if="phase === 'error'" class="mx-auto max-w-md px-4 py-16 text-center">
      <AlertTriangle :size="34" class="mx-auto text-ink-900" />
      <h1 class="mt-4 text-2xl font-semibold">No se pudo cargar la evaluación</h1>
      <p class="mt-2 text-ink-600">{{ error }}</p>
      <button class="btn-primary mt-6" @click="retry"><RefreshCw :size="16" /> Reintentar</button>
    </section>

    <!-- EXAMEN -->
    <template v-else-if="q">
      <div class="sticky top-16 z-30 border-b border-ink-200 bg-white md:top-[76px]">
        <div class="mx-auto flex max-w-6xl items-center gap-5 px-4 py-3 sm:px-6">
          <div class="min-w-0 flex-1">
            <p class="truncate text-xs font-semibold tracking-wider text-ink-500 uppercase">Módulo {{ roman(mod.number) }} · {{ mod.title }}</p>
            <div class="mt-2 h-1 bg-ink-100"><div class="h-full bg-ink-900 transition-all duration-500" :style="{ width: `${pctAnswered}%` }" /></div>
          </div>
          <p class="shrink-0 font-serif text-lg font-semibold text-ink-950 tabular-nums">{{ answered }}<span class="text-ink-400">/{{ total }}</span></p>
        </div>
      </div>

      <div class="mx-auto grid max-w-6xl gap-8 px-4 pt-8 pb-32 sm:px-6 md:pt-12 lg:grid-cols-[minmax(0,1fr)_280px] lg:pb-16">
        <section class="min-w-0">
          <Transition name="slide" mode="out-in">
            <div :key="q.id" class="border border-ink-200 bg-white p-6 shadow-doc sm:p-10">
              <div class="flex items-baseline gap-4 border-b border-ink-200 pb-5">
                <span class="font-serif text-4xl font-semibold text-ink-950">{{ String(progress.current + 1).padStart(2, '0') }}</span>
                <span class="kicker">Pregunta {{ progress.current + 1 }} de {{ total }}</span>
              </div>
              <h1 class="mt-6 font-serif text-xl leading-9 font-medium sm:text-2xl sm:leading-10">{{ q.text }}</h1>
              <div class="mt-8 space-y-3" role="radiogroup" :aria-label="`Opciones de la pregunta ${q.number}`">
                <button
                  v-for="o in q.options"
                  :key="o.id"
                  role="radio"
                  :aria-checked="progress.answers[q.id] === o.id"
                  class="flex w-full items-center gap-4 rounded-[3px] border p-3 pr-4 text-left transition sm:p-4"
                  :class="progress.answers[q.id] === o.id ? 'border-ink-950 bg-ink-900 text-white' : 'border-ink-300 bg-white hover:border-ink-900'"
                  @click="select(o.id)"
                >
                  <span
                    class="grid size-9 shrink-0 place-items-center rounded-[2px] border font-serif text-base font-semibold uppercase"
                    :class="progress.answers[q.id] === o.id ? 'border-white bg-white text-ink-950' : 'border-ink-300 text-ink-600'"
                  >
                    <Check v-if="progress.answers[q.id] === o.id" :size="18" :stroke-width="2.5" />
                    <template v-else>{{ o.letter }}</template>
                  </span>
                  <span class="text-[15px] leading-6 md:text-base" :class="progress.answers[q.id] === o.id ? 'text-white' : 'text-ink-800'">{{ o.text }}</span>
                </button>
              </div>
              <p class="mt-6 hidden text-xs text-ink-500 md:block">
                Atajos: <kbd class="rounded-[2px] border border-ink-300 px-1 font-mono">A</kbd>–<kbd class="rounded-[2px] border border-ink-300 px-1 font-mono">D</kbd> para elegir,
                <kbd class="rounded-[2px] border border-ink-300 px-1 font-mono">←</kbd> <kbd class="rounded-[2px] border border-ink-300 px-1 font-mono">→</kbd> para navegar.
              </p>
            </div>
          </Transition>

          <div class="mt-6 hidden items-center justify-between md:flex">
            <button class="btn-outline" :disabled="progress.current === 0" @click="go(progress.current - 1)"><ArrowLeft :size="16" /> Anterior</button>
            <button class="btn-primary !px-7" :disabled="progress.answers[q.id] == null" @click="nextOrFinish">
              {{ isLast ? 'Revisar y enviar' : 'Siguiente' }} <ArrowRight :size="16" />
            </button>
          </div>
        </section>

        <aside class="hidden lg:sticky lg:top-48 lg:block lg:self-start">
          <div class="card">
            <div class="border-b border-ink-200 px-5 py-4"><p class="kicker">Índice de preguntas</p></div>
            <div class="grid grid-cols-5 gap-1.5 p-5">
              <button
                v-for="(item, i) in questions"
                :key="item.id"
                class="aspect-square rounded-[2px] border text-sm font-semibold transition"
                :class="
                  i === progress.current
                    ? 'border-ink-950 bg-white text-ink-950 ring-2 ring-ink-950'
                    : progress.answers[item.id] != null
                      ? 'border-ink-900 bg-ink-900 text-white hover:bg-ink-700'
                      : 'border-ink-200 text-ink-500 hover:border-ink-500'
                "
                :aria-label="`Ir a la pregunta ${i + 1}`"
                @click="go(i)"
              >
                {{ i + 1 }}
              </button>
            </div>
            <div class="flex gap-4 px-5 text-xs text-ink-500">
              <span class="flex items-center gap-1.5"><span class="size-3 bg-ink-900" /> Contestada</span>
              <span class="flex items-center gap-1.5"><span class="size-3 border border-ink-300" /> Pendiente</span>
            </div>
            <div class="p-5"><button class="btn-primary w-full" :disabled="answered !== total" @click="confirmOpen = true"><Send :size="15" /> Enviar evaluación</button></div>
          </div>
        </aside>
      </div>

      <!-- Barra inferior (móvil) -->
      <div class="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-white px-4 pt-3 md:hidden">
        <div class="flex items-center gap-2">
          <button class="btn-outline !px-3" :disabled="progress.current === 0" aria-label="Anterior" @click="go(progress.current - 1)"><ArrowLeft :size="18" /></button>
          <button class="btn-outline !px-3" aria-label="Índice de preguntas" @click="mapOpen = true"><Grid3x3 :size="18" /></button>
          <button class="btn-primary flex-1" :disabled="progress.answers[q.id] == null" @click="nextOrFinish">
            {{ isLast ? 'Revisar y enviar' : 'Siguiente' }} <ArrowRight :size="16" />
          </button>
        </div>
      </div>

      <!-- Índice (móvil) y confirmación -->
      <Transition name="page">
        <div v-if="mapOpen || confirmOpen" class="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/60 sm:items-center sm:p-4" @click.self="mapOpen = confirmOpen = false">
          <div v-if="mapOpen" class="pb-safe w-full border-t border-ink-200 bg-white p-6">
            <div class="flex items-center justify-between">
              <p class="kicker">Índice de preguntas</p>
              <button class="grid size-9 place-items-center border border-ink-200" aria-label="Cerrar" @click="mapOpen = false"><X :size="16" /></button>
            </div>
            <div class="mt-5 grid grid-cols-5 gap-2">
              <button
                v-for="(item, i) in questions"
                :key="item.id"
                class="aspect-square rounded-[2px] border text-base font-semibold"
                :class="i === progress.current ? 'border-ink-950 ring-2 ring-ink-950' : progress.answers[item.id] != null ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-200 text-ink-500'"
                @click="go(i)"
              >
                {{ i + 1 }}
              </button>
            </div>
            <p class="mt-4 text-sm text-ink-500">{{ answered }} de {{ total }} contestadas</p>
          </div>

          <div v-else role="dialog" aria-modal="true" aria-labelledby="confirm-title" class="pb-safe w-full max-w-md border border-ink-200 bg-white p-7 sm:p-8">
            <p class="kicker">Confirmación</p>
            <h2 id="confirm-title" class="mt-3 text-2xl font-semibold">{{ unanswered.length ? 'Faltan preguntas por contestar' : '¿Enviar la evaluación?' }}</h2>
            <p class="mt-3 leading-7 text-ink-600">
              <template v-if="unanswered.length">Debe responder todas las preguntas para poder enviar.</template>
              <template v-else>Se contestaron las {{ total }} preguntas. Una vez enviada, no será posible modificar las respuestas.</template>
            </p>
            <div v-if="unanswered.length" class="mt-4 flex flex-wrap gap-2">
              <button v-for="u in unanswered" :key="u.x.id" class="btn-outline !min-h-9 !px-3" @click="go(u.i); confirmOpen = false">Pregunta {{ u.i + 1 }}</button>
            </div>
            <p v-if="error" class="mt-4 flex gap-2 border-l-2 border-ink-900 bg-ink-50 px-4 py-3 text-sm font-semibold text-ink-900"><AlertTriangle :size="16" class="mt-0.5 shrink-0" /> {{ error }}</p>
            <div class="mt-7 flex flex-col-reverse gap-3 border-t border-ink-200 pt-6 sm:flex-row sm:justify-end">
              <button class="btn-ghost" @click="confirmOpen = false">Seguir revisando</button>
              <button v-if="!unanswered.length" class="btn-primary" :disabled="submitting" @click="finish">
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
