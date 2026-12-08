<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { AlertTriangle, ArrowLeft, ArrowRight, Check, CloudCheck, Grid3x3, LoaderCircle, RefreshCw, Send, X } from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { roman } from '../lib/topics';
import { api, ApiError, type Question } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useProgress } from '../lib/progress';
import { MAX_ATTEMPTS, PASSING_SCORE } from '../data/catalog';

const router = useRouter();
const { course, module } = useCurrentCourse();
const mod = computed(() => module.value!);
const auth = useAuth();
const { refresh, statusOf } = useProgress();
const params = computed(() => ({ courseId: course.value.id, moduleId: mod.value.id }));

type Phase = 'loading' | 'intro' | 'exam' | 'error';
const phase = ref<Phase>('loading');
const error = ref('');
const notice = ref('');
const questions = ref<Question[]>([]);
const answers = ref<Record<number, number>>({});
const current = ref(0);
const evaluationId = ref<number | null>(null);
const attempt = ref(1);
const savingAnswer = ref(false);
const savingProgress = ref(false);
const pendingPosition = ref<number | null>(null);
const submitting = ref(false);
const canRetryFinish = ref(false);
const confirmOpen = ref(false);
const mapOpen = ref(false);

const total = computed(() => questions.value.length);
const q = computed(() => questions.value[current.value]);
const answered = computed(() => questions.value.filter((x) => answers.value[x.id] != null).length);
const allAnswered = computed(() => total.value > 0 && answered.value === total.value);
const unanswered = computed(() => questions.value.map((x, i) => ({ x, i })).filter(({ x }) => answers.value[x.id] == null));
const isLast = computed(() => current.value === total.value - 1);
const pctAnswered = computed(() => (total.value ? (answered.value / total.value) * 100 : 0));
/** Se avanza en orden: solo hasta la primera pregunta sin contestar (regla del backend 3.0.0). */
const maxReachable = computed(() => {
  const i = questions.value.findIndex((x) => answers.value[x.id] == null);
  return i === -1 ? Math.max(total.value - 1, 0) : i;
});
const busy = computed(() => savingAnswer.value || savingProgress.value || submitting.value);

function applyOrder(order: number[]) {
  if (!order.length) return;
  const byId = new Map(questions.value.map((x) => [x.id, x]));
  const ordered = order.map((id) => byId.get(id)).filter((x): x is Question => !!x);
  if (ordered.length !== order.length) throw new Error('No se pudieron recuperar todas las preguntas de esta evaluación.');
  questions.value = ordered;
}

async function load() {
  phase.value = 'loading';
  error.value = '';
  try {
    // El avance se consulta aquí porque de él sale el número de intento.
    const [list, data] = await Promise.all([api.questions(mod.value.apiId), api.evaluations.current(mod.value.apiId), refresh()]);
    const ev = data.has_evaluation ? data.evaluation : null;
    if (ev?.completed) return void router.replace({ name: 'result', params: params.value });
    // Sin intento abierto o sin video registrado: primero el video.
    if (!ev || !ev.video_completed) return void router.replace({ name: 'player', params: params.value });

    questions.value = Array.isArray(list) ? list : [];
    if (!questions.value.length) throw new Error('El cuestionario de este módulo todavía no está disponible.');
    evaluationId.value = ev.id;
    // El backend no envía `attempt_number` mientras el intento está abierto:
    // es el siguiente a los ya concluidos (antes se mostraba «2 de 3» en el tercero).
    attempt.value = ev.attempt_number ?? Math.min((statusOf(mod.value.apiId)?.attempts ?? 0) + 1, MAX_ATTEMPTS);
    answers.value = {};
    for (const a of ev.answers ?? []) answers.value[a.question_id] = a.option_id;
    applyOrder(ev.question_order ?? []);
    current.value = Math.min(Math.max(ev.current_question ?? 0, 0), maxReachable.value);
    phase.value = answered.value === 0 && current.value === 0 ? 'intro' : 'exam';
  } catch (e) {
    error.value = (e as Error).message;
    phase.value = 'error';
  }
}

async function select(optionId: number) {
  if (!q.value || !evaluationId.value || savingAnswer.value || submitting.value) return;
  const questionId = q.value.id;
  const previous = answers.value[questionId];
  if (previous === optionId) return;
  savingAnswer.value = true;
  error.value = '';
  answers.value = { ...answers.value, [questionId]: optionId };
  try {
    await api.evaluations.saveAnswer(evaluationId.value, questionId, optionId);
    notice.value = 'Respuesta guardada';
  } catch (e) {
    error.value = (e as Error).message;
    const reverted = { ...answers.value };
    if (previous == null) delete reverted[questionId];
    else reverted[questionId] = previous;
    answers.value = reverted;
  } finally {
    savingAnswer.value = false;
  }
}

/** Guarda la posición en el servidor y luego navega, para poder reanudar en otro momento. */
async function go(i: number) {
  if (i < 0 || i >= total.value || i > maxReachable.value || i === current.value || !evaluationId.value || busy.value) return;
  savingProgress.value = true;
  error.value = '';
  try {
    await api.evaluations.saveProgress(evaluationId.value, i);
    pendingPosition.value = null;
    current.value = i;
    mapOpen.value = false;
  } catch (e) {
    pendingPosition.value = i;
    error.value = `No se pudo guardar su avance. ${(e as Error).message}`;
  } finally {
    savingProgress.value = false;
  }
}

function nextOrFinish() {
  if (!q.value || answers.value[q.value.id] == null) return;
  if (isLast.value) openConfirm();
  else void go(current.value + 1);
}

function openConfirm() {
  error.value = '';
  canRetryFinish.value = false;
  confirmOpen.value = true;
}

async function finish() {
  if (!allAnswered.value || !evaluationId.value || submitting.value) return;
  submitting.value = true;
  error.value = '';
  try {
    await api.evaluations.finish(evaluationId.value);
    await refresh();
    void router.replace({ name: 'result', params: params.value });
  } catch (e) {
    const err = e as ApiError;
    // Ya finalizada (por ejemplo, desde otra pestaña): mostrar el resultado registrado.
    if (err.status === 409) return void router.replace({ name: 'result', params: params.value });
    canRetryFinish.value = true;
    error.value = err.status === 0 ? 'No se pudo conectar con el servidor. Sus respuestas siguen guardadas; puede reintentar el envío.' : err.message;
  } finally {
    submitting.value = false;
  }
}

function onKey(e: KeyboardEvent) {
  if (phase.value !== 'exam' || confirmOpen.value || mapOpen.value || !q.value) return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  const byLetter = q.value.options.find((o) => o.letter.toLowerCase() === k);
  const byNumber = /^[1-9]$/.test(k) ? q.value.options[Number(k) - 1] : undefined;
  const option = byLetter ?? byNumber;
  if (option) return void select(option.id);
  if (e.key === 'ArrowRight') nextOrFinish();
  if (e.key === 'ArrowLeft') void go(current.value - 1);
}

onMounted(() => {
  window.addEventListener('keydown', onKey);
  void load();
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
              <p class="kicker">Participante</p>
              <p class="mt-1 font-serif text-xl font-semibold text-ink-950">{{ auth.fullName.value }}</p>
            </div>
            <p class="tag border-ink-300 text-ink-700">Intento {{ attempt }} de {{ MAX_ATTEMPTS }}</p>
          </div>
          <p class="kicker mt-8">Instrucciones</p>
          <ol class="mt-4 space-y-4">
            <li class="flex gap-4"><span class="font-serif text-lg text-ink-500">I.</span><p class="leading-7 text-ink-700">La evaluación consta de <b>{{ total }} reactivos</b> de opción múltiple, presentados uno por pantalla y en orden.</p></li>
            <li class="flex gap-4"><span class="font-serif text-lg text-ink-500">II.</span><p class="leading-7 text-ink-700">Cada respuesta se guarda al seleccionarla. Si sale, podrá continuar después desde la misma pregunta.</p></li>
            <li class="flex gap-4"><span class="font-serif text-lg text-ink-500">III.</span><p class="leading-7 text-ink-700">Puede regresar a preguntas anteriores y cambiar sus respuestas antes del envío, que es definitivo.</p></li>
            <li class="flex gap-4"><span class="font-serif text-lg text-ink-500">IV.</span><p class="leading-7 text-ink-700">Para acreditar se requieren al menos <b>{{ PASSING_SCORE }} de 100 puntos</b>. Hay {{ MAX_ATTEMPTS }} intentos por módulo.</p></li>
          </ol>
          <p v-if="error" class="mt-6 flex gap-2 border-l-2 border-ink-900 bg-ink-50 px-4 py-3 text-sm font-semibold text-ink-900"><AlertTriangle :size="16" class="mt-0.5 shrink-0" /> {{ error }}</p>
          <div class="mt-10 flex flex-col-reverse gap-3 border-t border-ink-200 pt-6 sm:flex-row sm:justify-end">
            <RouterLink :to="{ name: 'player', params }" class="btn-ghost">Volver al módulo</RouterLink>
            <button class="btn-primary !min-h-12 !px-7" @click="phase = 'exam'">Comenzar evaluación <ArrowRight :size="16" /></button>
          </div>
        </div>
      </div>
    </section>

    <!-- CARGANDO / ERROR -->
    <section v-else-if="phase === 'loading'" class="grid min-h-[60dvh] place-items-center text-ink-600">
      <div class="flex flex-col items-center gap-3 text-sm"><LoaderCircle :size="32" class="animate-spin text-ink-900" /> Recuperando su evaluación…</div>
    </section>
    <section v-else-if="phase === 'error'" class="mx-auto max-w-md px-4 py-16 text-center">
      <AlertTriangle :size="34" class="mx-auto text-ink-900" />
      <h1 class="mt-4 text-2xl font-semibold">No se pudo cargar la evaluación</h1>
      <p class="mt-2 text-ink-600">{{ error }}</p>
      <div class="mt-6 flex flex-wrap justify-center gap-3">
        <button class="btn-primary" @click="load"><RefreshCw :size="16" /> Reintentar</button>
        <RouterLink :to="{ name: 'player', params }" class="btn-outline">Volver al módulo</RouterLink>
      </div>
    </section>

    <!-- EXAMEN -->
    <template v-else-if="q">
      <div class="sticky top-16 z-30 border-b border-ink-200 bg-white md:top-[76px]">
        <div class="mx-auto flex max-w-6xl items-center gap-5 px-4 py-3 sm:px-6">
          <div class="min-w-0 flex-1">
            <p class="truncate text-xs font-semibold tracking-wider text-ink-500 uppercase">Módulo {{ roman(mod.number) }} · {{ mod.title }}</p>
            <div class="mt-2 h-1 bg-ink-100"><div class="h-full bg-ink-900 transition-all duration-500" :style="{ width: `${pctAnswered}%` }" /></div>
          </div>
          <p class="hidden shrink-0 items-center gap-1.5 text-xs text-ink-500 sm:flex" aria-live="polite">
            <template v-if="savingAnswer || savingProgress"><LoaderCircle :size="14" class="animate-spin" /> Guardando…</template>
            <template v-else-if="notice"><CloudCheck :size="14" /> {{ notice }}</template>
          </p>
          <p class="shrink-0 font-serif text-lg font-semibold text-ink-950 tabular-nums">{{ answered }}<span class="text-ink-500">/{{ total }}</span></p>
        </div>
      </div>

      <div class="mx-auto grid max-w-6xl gap-8 px-4 pt-8 pb-32 sm:px-6 md:pt-12 lg:grid-cols-[minmax(0,1fr)_280px] lg:pb-16">
        <section class="min-w-0">
          <Transition name="slide" mode="out-in">
            <div :key="q.id" class="border border-ink-200 bg-white p-6 shadow-doc sm:p-10">
              <div class="flex items-baseline gap-4 border-b border-ink-200 pb-5">
                <span class="font-serif text-4xl font-semibold text-ink-950">{{ String(current + 1).padStart(2, '0') }}</span>
                <span class="kicker">Pregunta {{ current + 1 }} de {{ total }}</span>
              </div>
              <h1 class="mt-6 font-serif text-xl leading-9 font-medium sm:text-2xl sm:leading-10">{{ q.text }}</h1>
              <p v-if="error && !confirmOpen" class="mt-6 flex gap-2 border-l-2 border-ink-900 bg-ink-100 px-4 py-3 text-sm font-semibold text-ink-950" role="alert">
                <AlertTriangle :size="16" class="mt-0.5 shrink-0" />
                <span>{{ error }} <button v-if="pendingPosition !== null" class="underline underline-offset-2" @click="go(pendingPosition)">Reintentar</button></span>
              </p>
              <div class="mt-8 space-y-3" role="radiogroup" :aria-label="`Opciones de la pregunta ${q.number}`">
                <button
                  v-for="o in q.options"
                  :key="o.id"
                  role="radio"
                  :aria-checked="answers[q.id] === o.id"
                  :disabled="savingAnswer || submitting"
                  class="flex w-full items-center gap-4 rounded-[3px] border p-3 pr-4 text-left transition disabled:cursor-wait sm:p-4"
                  :class="answers[q.id] === o.id ? 'border-ink-950 bg-ink-900 text-white' : 'border-ink-300 bg-white hover:border-ink-900'"
                  @click="select(o.id)"
                >
                  <span
                    class="grid size-9 shrink-0 place-items-center rounded-[2px] border font-serif text-base font-semibold uppercase"
                    :class="answers[q.id] === o.id ? 'border-white bg-white text-ink-950' : 'border-ink-300 text-ink-600'"
                  >
                    <Check v-if="answers[q.id] === o.id" :size="18" :stroke-width="2.5" />
                    <template v-else>{{ o.letter }}</template>
                  </span>
                  <span class="text-[15px] leading-6 md:text-base" :class="answers[q.id] === o.id ? 'text-white' : 'text-ink-800'">{{ o.text }}</span>
                </button>
              </div>
              <p class="mt-6 hidden text-xs text-ink-500 md:block">
                Atajos: <kbd class="rounded-[2px] border border-ink-300 px-1 font-mono">A</kbd>–<kbd class="rounded-[2px] border border-ink-300 px-1 font-mono">D</kbd> para elegir,
                <kbd class="rounded-[2px] border border-ink-300 px-1 font-mono">←</kbd> <kbd class="rounded-[2px] border border-ink-300 px-1 font-mono">→</kbd> para navegar.
              </p>
            </div>
          </Transition>

          <div class="mt-6 hidden items-center justify-between md:flex">
            <button class="btn-outline" :disabled="current === 0 || busy" @click="go(current - 1)"><ArrowLeft :size="16" /> Anterior</button>
            <button class="btn-primary !px-7" :disabled="answers[q.id] == null || busy" @click="nextOrFinish">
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
                class="aspect-square rounded-[2px] border text-sm font-semibold transition disabled:cursor-not-allowed"
                :class="
                  i === current
                    ? 'border-ink-950 bg-white text-ink-950 ring-2 ring-ink-950'
                    : answers[item.id] != null
                      ? 'border-ink-900 bg-ink-900 text-white hover:bg-ink-700'
                      : i <= maxReachable
                        ? 'border-ink-400 text-ink-700 hover:border-ink-900'
                        : 'border-ink-200 text-ink-500'
                "
                :disabled="i > maxReachable"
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
            <div class="p-5"><button class="btn-primary w-full" :disabled="!allAnswered || busy" @click="openConfirm"><Send :size="15" /> Enviar evaluación</button></div>
          </div>
        </aside>
      </div>

      <!-- Barra inferior (móvil) -->
      <div class="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-white px-4 pt-3 md:hidden">
        <div class="flex items-center gap-2">
          <button class="btn-outline !px-3" :disabled="current === 0 || busy" aria-label="Anterior" @click="go(current - 1)"><ArrowLeft :size="18" /></button>
          <button class="btn-outline !px-3" aria-label="Índice de preguntas" @click="mapOpen = true"><Grid3x3 :size="18" /></button>
          <button class="btn-primary flex-1" :disabled="answers[q.id] == null || busy" @click="nextOrFinish">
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
                :class="i === current ? 'border-ink-950 ring-2 ring-ink-950' : answers[item.id] != null ? 'border-ink-900 bg-ink-900 text-white' : i <= maxReachable ? 'border-ink-400 text-ink-700' : 'border-ink-200 text-ink-500'"
                :disabled="i > maxReachable"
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
              <template v-else>Se contestaron las {{ total }} preguntas. Una vez enviada, no será posible modificar las respuestas y se calificará este intento ({{ attempt }} de {{ MAX_ATTEMPTS }}).</template>
            </p>
            <div v-if="unanswered.length" class="mt-4 flex flex-wrap gap-2">
              <button v-for="u in unanswered" :key="u.x.id" class="btn-outline !min-h-9 !px-3" @click="go(u.i); confirmOpen = false">Pregunta {{ u.i + 1 }}</button>
            </div>
            <p v-if="error" class="mt-4 flex gap-2 border-l-2 border-ink-900 bg-ink-50 px-4 py-3 text-sm font-semibold text-ink-900"><AlertTriangle :size="16" class="mt-0.5 shrink-0" /> {{ error }}</p>
            <div class="mt-7 flex flex-col-reverse gap-3 border-t border-ink-200 pt-6 sm:flex-row sm:justify-end">
              <button class="btn-ghost" @click="confirmOpen = false">Seguir revisando</button>
              <button v-if="!unanswered.length" class="btn-primary" :disabled="submitting" @click="finish">
                <LoaderCircle v-if="submitting" :size="16" class="animate-spin" />
                {{ submitting ? 'Enviando…' : canRetryFinish ? 'Reintentar envío' : 'Enviar evaluación' }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </template>
  </div>
</template>
