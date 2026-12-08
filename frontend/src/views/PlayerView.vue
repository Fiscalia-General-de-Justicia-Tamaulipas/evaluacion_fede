<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronRight,
  ClipboardList,
  Info,
  Keyboard,
  LoaderCircle,
  Lock,
  Play,
  PlayCircle,
  RefreshCw,
} from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { api, type CurrentEvaluation } from '../lib/api';
import { attemptsUsed, stateOf, useProgress, videoProgress } from '../lib/progress';
import { formatDuration, formatTime } from '../lib/format';
import { roman } from '../lib/topics';
import { MAX_ATTEMPTS, PASSING_SCORE } from '../data/catalog';
import VideoPlayer from '../components/VideoPlayer.vue';
import SectionHead from '../components/SectionHead.vue';
import ModuleTopics from '../components/ModuleTopics.vue';
import DocumentList from '../components/DocumentList.vue';
import FieldError from '../components/auth/FieldError.vue';

const MIN_PLAYED_SECONDS = 10;

const { course, module } = useCurrentCourse();
const mod = computed(() => module.value!);
const { refresh, statusOf } = useProgress();
const status = computed(() => statusOf(mod.value.apiId));
const state = computed(() => stateOf(status.value, true));
const params = computed(() => ({ courseId: course.value.id, moduleId: mod.value.id }));
const nextModule = computed(() => course.value.modules.find((m) => m.number === mod.value.number + 1));

// ---------- Evaluación en curso (backend) ----------
type Active = { id: number; nonce: string; videoDone: boolean; answered: number };
const phase = ref<'loading' | 'error' | 'ready'>('loading');
const loadError = ref('');
const active = ref<Active | null>(null);
const last = ref<NonNullable<CurrentEvaluation['evaluation']> | null>(null);
const starting = ref(false);
const registering = ref(false);
const message = ref('');
const canRetryRegister = ref(false);
const justFinished = ref(false);

function applyStart(data: { evaluation_id: number; video_session_nonce: string; video_completed: boolean; answers?: unknown[] }) {
  active.value = { id: data.evaluation_id, nonce: data.video_session_nonce, videoDone: data.video_completed, answered: data.answers?.length ?? 0 };
}

async function load() {
  phase.value = 'loading';
  loadError.value = '';
  try {
    const [, current] = await Promise.all([refresh(), api.evaluations.current(mod.value.apiId)]);
    const ev = current.has_evaluation ? current.evaluation : null;
    active.value = null;
    last.value = null;
    if (ev && !ev.completed) {
      active.value = { id: ev.id, nonce: ev.video_session_nonce ?? '', videoDone: ev.video_completed, answered: ev.answers?.length ?? 0 };
      // Sin nonce no se puede registrar el video: el backend entrega uno al reanudar.
      if (!ev.video_completed && !active.value.nonce) applyStart(await api.evaluations.start(mod.value.apiId));
    } else if (ev) {
      last.value = ev;
    }
    phase.value = 'ready';
  } catch (e) {
    loadError.value = (e as Error).message;
    phase.value = 'error';
  }
}

/** Abre un intento nuevo (o recupera el que está en curso). */
async function start() {
  if (starting.value) return;
  starting.value = true;
  message.value = '';
  try {
    const data = await api.evaluations.start(mod.value.apiId);
    if (!data?.video_session_nonce) throw new Error('No se pudo iniciar una sesión válida de reproducción.');
    applyStart(data);
    void refresh();
  } catch (e) {
    message.value = (e as Error).message;
  } finally {
    starting.value = false;
  }
}

/**
 * Modo de la pantalla:
 * - watching: intento abierto, video pendiente (no se puede adelantar).
 * - ready-exam: video registrado, evaluación disponible.
 * - start: sin intento abierto y con intentos disponibles.
 * - review: módulo acreditado o sin intentos; el video se puede consultar libremente.
 * - locked: el módulo anterior no está acreditado.
 */
const mode = computed(() => {
  if (active.value) return active.value.videoDone ? 'ready-exam' : 'watching';
  if (state.value === 'acreditado' || state.value === 'agotado') return 'review';
  if (state.value === 'bloqueado') return 'locked';
  return 'start';
});

// ---------- Video ----------
const videoKey = computed(() => (active.value ? `ev-${active.value.id}` : `review-${mod.value.id}`));
const progress = computed(() => videoProgress(videoKey.value));
// Habilitación temporal: permitir buscar adelante durante la reproducción.
const unlocked = computed(() => true);

function onProgress(v: { watched: number; position: number; duration: number; played: number }) {
  const p = progress.value;
  p.watched = Math.max(p.watched, v.watched);
  p.position = v.position >= v.duration - 1 ? 0 : v.position;
  p.played = Math.max(p.played, v.played);
  if (v.duration) p.duration = v.duration;
}

async function onCompleted(v: { played: number }) {
  progress.value.played = Math.max(progress.value.played, v.played);
  if (mode.value === 'watching') await registerVideo();
}

async function registerVideo() {
  const ev = active.value;
  if (!ev || ev.videoDone || registering.value) return;
  message.value = '';
  canRetryRegister.value = false;
  const played = Math.floor(progress.value.played * 10) / 10;
  if (played < MIN_PLAYED_SECONDS) {
    message.value = 'No se registró suficiente tiempo de reproducción. Reproduzca el video desde el inicio, sin saltos.';
    return;
  }
  registering.value = true;
  try {
    await api.evaluations.videoCompleted(ev.id, ev.nonce, played);
    ev.videoDone = true;
    justFinished.value = true;
    void refresh();
  } catch (e) {
    message.value = (e as Error).message;
    canRetryRegister.value = true;
  } finally {
    registering.value = false;
  }
}

const watchedPct = computed(() => {
  if (unlocked.value && mode.value !== 'review') return 100;
  const p = progress.value;
  return p.duration ? Math.min(Math.round((p.watched / p.duration) * 100), mode.value === 'review' ? 100 : 99) : 0;
});
const remaining = computed(() => Math.max(progress.value.duration - progress.value.watched, 0));

// Aquí no hay intento abierto: el siguiente es el número de concluidos más uno.
const attemptsDone = computed(() => status.value?.attempts ?? 0);
const startLabel = computed(() => (attemptsDone.value > 0 ? `Nuevo intento (${Math.min(attemptsDone.value + 1, MAX_ATTEMPTS)} de ${MAX_ATTEMPTS})` : 'Iniciar módulo'));
const examLabel = computed(() => (active.value && active.value.answered > 0 ? 'Continuar evaluación' : 'Presentar evaluación'));

const tab = ref<'topics' | 'docs' | 'about'>('topics');
const tabs = computed(() => [
  { id: 'topics' as const, label: 'Temas' },
  ...(mod.value.documents.length ? [{ id: 'docs' as const, label: 'Material de consulta' }] : []),
  { id: 'about' as const, label: 'Acerca del módulo' },
]);

const shortcuts = [
  ['Espacio / K', 'Reproducir o pausar'],
  ['← / →', 'Retroceder o avanzar 5 s'],
  ['J', 'Retroceder 10 s'],
  ['M', 'Silenciar'],
  ['F', 'Pantalla completa'],
];

onMounted(load);
watch(() => mod.value.id, () => {
  justFinished.value = false;
  message.value = '';
  tab.value = 'topics';
  void load();
});
</script>

<template>
  <div>
    <!-- Sala de proyección -->
    <section class="bg-ink-900">
      <div class="mx-auto max-w-7xl sm:px-6 sm:pt-6 sm:pb-8">
        <nav class="hidden flex-wrap items-center gap-1.5 pb-5 text-xs tracking-wide text-white/75 sm:flex" aria-label="Migas de pan">
          <RouterLink to="/" class="hover:text-white">Inicio</RouterLink>
          <ChevronRight :size="13" />
          <RouterLink :to="{ name: 'modules', params: { courseId: course.id } }" class="hover:text-white">{{ course.shortTitle }}</RouterLink>
          <ChevronRight :size="13" />
          <span class="text-white">Módulo {{ roman(mod.number) }}</span>
        </nav>

        <VideoPlayer
          v-if="phase === 'ready' && mode !== 'start' && mode !== 'locked'"
          :key="videoKey"
          :src="mod.video.src"
          :title="mod.video.title"
          :subtitle="`Módulo ${roman(mod.number)}`"
          :watched="progress.watched"
          :position="progress.position"
          :played="progress.played"
          :unlocked="unlocked"
          @progress="onProgress"
          @completed="onCompleted"
        />

        <!-- Portada del módulo antes de abrir un intento -->
        <div v-else class="relative isolate grid aspect-video max-h-[70dvh] w-full place-items-center overflow-hidden bg-ink-950 text-white sm:border sm:border-white/15">
          <div class="bg-facets absolute inset-0 -z-10 opacity-80" />
          <div v-if="phase === 'loading'" class="flex flex-col items-center gap-3 text-sm text-white/85">
            <LoaderCircle :size="30" class="animate-spin" /> Consultando el estado del módulo…
          </div>
          <div v-else-if="phase === 'error'" class="max-w-md px-6 text-center">
            <AlertTriangle :size="30" class="mx-auto" />
            <p class="mt-3 font-semibold">No se pudo consultar el módulo</p>
            <p class="mt-1 text-sm text-white/85">{{ loadError }}</p>
            <button class="btn-light mt-5" @click="load"><RefreshCw :size="15" /> Reintentar</button>
          </div>
          <div v-else class="max-w-xl px-6 text-center">
            <p class="kicker !text-white/80">Módulo {{ roman(mod.number) }}</p>
            <p class="mt-3 font-serif text-xl leading-snug font-semibold text-balance sm:text-3xl">{{ mod.title }}</p>
            <template v-if="mode === 'locked'">
              <p class="mx-auto mt-4 flex max-w-sm items-center justify-center gap-2 text-sm text-white/85">
                <Lock :size="15" class="shrink-0" /> Disponible al acreditar el Módulo {{ roman(mod.number - 1) }}.
              </p>
              <RouterLink :to="{ name: 'modules', params: { courseId: course.id } }" class="btn-outline-light mt-6">Ver módulos</RouterLink>
            </template>
            <template v-else>
              <button class="group mx-auto mt-6 flex items-center gap-4 text-left" :disabled="starting" @click="start">
                <span class="grid size-16 place-items-center rounded-full bg-white text-ink-950 transition group-hover:scale-105 sm:size-20">
                  <LoaderCircle v-if="starting" :size="26" class="animate-spin" />
                  <Play v-else :size="26" fill="currentColor" class="ml-1" />
                </span>
                <span>
                  <span class="block font-semibold">{{ startLabel }}</span>
                  <span class="block text-sm text-white/80">Puedes adelantar manualmente durante la reproducción.</span>
                </span>
              </button>
            </template>
          </div>
        </div>
      </div>
    </section>

    <div class="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 md:py-14 lg:grid-cols-[minmax(0,1fr)_340px]">
      <!-- Estado del módulo (primero en móvil) -->
      <aside class="space-y-5 lg:sticky lg:top-28 lg:order-2 lg:self-start">
        <FieldError v-if="justFinished" kind="success" class="animate-fade-up"><b>Reproducción registrada.</b> La evaluación del módulo está disponible.</FieldError>
        <FieldError v-if="message">
          {{ message }}
          <button v-if="canRetryRegister" class="ml-1 underline underline-offset-2" @click="registerVideo">Reintentar registro</button>
        </FieldError>

        <div class="card">
          <div class="flex items-center justify-between gap-3 border-b border-ink-200 bg-ink-900 px-6 py-4">
            <p class="kicker !text-white/85">Ruta del módulo</p>
            <p v-if="status" class="text-xs font-semibold text-white/85 tabular-nums">Intentos: {{ attemptsUsed(status) }} de {{ MAX_ATTEMPTS }}</p>
          </div>

          <div v-if="mode === 'watching' || mode === 'review'" class="px-6 pt-5">
            <div class="flex justify-between text-xs font-semibold tracking-wider text-ink-500 uppercase">
              <span>Video visto</span><span class="tabular-nums">{{ watchedPct }} %</span>
            </div>
            <div class="mt-2 h-1 bg-ink-100"><div class="h-full bg-ink-900 transition-all duration-700" :style="{ width: `${watchedPct}%` }" /></div>
            <p class="mt-2 text-xs text-ink-500">
              <template v-if="mode === 'review'">Consulta libre del material.</template>
              <template v-else-if="registering">Registrando la reproducción…</template>
              <template v-else-if="progress.duration">Restan {{ formatTime(remaining) }}.</template>
              <template v-else>Inicie la reproducción del video.</template>
            </p>
          </div>

          <ol class="border-ink-200" :class="mode === 'watching' || mode === 'review' ? 'mt-4 border-t' : ''">
            <li class="flex items-center gap-4 border-b border-ink-200 px-6 py-4" :class="mode === 'watching' ? 'bg-ink-50' : ''">
              <PlayCircle :size="20" :stroke-width="1.6" class="text-ink-900" />
              <div class="min-w-0 flex-1">
                <p class="text-sm font-semibold text-ink-950">1. Video del módulo</p>
                <p class="text-xs text-ink-500">{{ progress.duration ? formatDuration(progress.duration) : 'Reproducción completa' }}</p>
              </div>
              <Check v-if="mode === 'ready-exam' || state === 'acreditado'" :size="18" class="text-ink-900" />
            </li>
            <li class="flex items-center gap-4 border-b border-ink-200 px-6 py-4" :class="mode === 'ready-exam' ? 'bg-ink-50' : ''">
              <ClipboardList :size="20" :stroke-width="1.6" :class="mode === 'ready-exam' || mode === 'review' ? 'text-ink-900' : 'text-ink-500'" />
              <div class="min-w-0 flex-1">
                <p class="text-sm font-semibold" :class="mode === 'ready-exam' || mode === 'review' ? 'text-ink-950' : 'text-ink-600'">2. Evaluación</p>
                <p class="text-xs text-ink-500">
                  <template v-if="state === 'acreditado'">Acreditada · {{ status?.best_score }} / 100</template>
                  <template v-else-if="state === 'agotado'">Sin intentos disponibles</template>
                  <template v-else-if="mode === 'ready-exam'">Disponible · mínimo {{ PASSING_SCORE }} / 100</template>
                  <template v-else>Se habilita al terminar el video</template>
                </p>
              </div>
              <Check v-if="state === 'acreditado'" :size="18" class="text-ink-900" />
              <Lock v-else-if="mode === 'watching' || mode === 'start' || mode === 'locked'" :size="16" class="text-ink-500" />
            </li>
          </ol>

          <div class="p-6">
            <RouterLink v-if="mode === 'ready-exam'" :to="{ name: 'exam', params }" class="btn-primary !min-h-12 w-full">{{ examLabel }} <ArrowRight :size="16" /></RouterLink>
            <template v-else-if="mode === 'review'">
              <RouterLink :to="{ name: 'result', params }" class="btn-primary !min-h-12 w-full">Ver resultado <ArrowRight :size="16" /></RouterLink>
              <RouterLink
                v-if="state === 'acreditado' && nextModule"
                :to="{ name: 'player', params: { courseId: course.id, moduleId: nextModule.id } }"
                class="btn-outline mt-3 w-full"
              >
                Ir al Módulo {{ roman(nextModule.number) }}
              </RouterLink>
            </template>
            <button v-else-if="mode === 'start'" class="btn-primary !min-h-12 w-full" :disabled="starting || phase !== 'ready'" @click="start">
              <LoaderCircle v-if="starting" :size="16" class="animate-spin" /> {{ startLabel }}
            </button>
            <RouterLink v-else-if="mode === 'locked'" :to="{ name: 'modules', params: { courseId: course.id } }" class="btn-outline !min-h-12 w-full">Ver módulos</RouterLink>
            <button v-else disabled class="btn !min-h-12 w-full border border-ink-200 bg-ink-50 text-ink-500 !opacity-100"><Lock :size="15" /> Evaluación bloqueada</button>

            <p v-if="mode === 'watching'" class="mt-3 flex gap-2 text-xs leading-5 text-ink-500">
              <Info :size="14" class="mt-0.5 shrink-0" /> Puede pausar, retomar y adelantar el video manualmente; el avance se conserva en esta pestaña.
            </p>
            <p v-if="mode === 'start' && last && !last.passed" class="mt-3 text-xs leading-5 text-ink-600">
              Intento anterior: {{ last.score ?? 0 }} / 100. Cada intento nuevo requiere ver el video completo otra vez.
            </p>
          </div>
        </div>

        <details class="card hidden p-5 lg:block">
          <summary class="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-ink-800"><Keyboard :size="16" /> Atajos de teclado</summary>
          <dl class="mt-4 space-y-2 text-sm">
            <div v-for="[k, v] in shortcuts" :key="k" class="flex justify-between gap-3">
              <dt><kbd class="rounded-[2px] border border-ink-300 bg-ink-50 px-1.5 py-0.5 font-mono text-xs">{{ k }}</kbd></dt>
              <dd class="text-ink-600">{{ v }}</dd>
            </div>
          </dl>
        </details>
      </aside>

      <!-- Información del módulo -->
      <section class="min-w-0 lg:order-1">
        <p class="kicker">Módulo {{ roman(mod.number) }} · {{ course.shortTitle }}</p>
        <h1 class="mt-3 text-3xl leading-tight font-semibold text-balance sm:text-4xl">{{ mod.title }}</h1>

        <div class="mt-8 flex h-11 gap-6 overflow-x-auto border-b border-ink-200 sm:gap-8" role="tablist">
          <button
            v-for="t in tabs"
            :key="t.id"
            role="tab"
            :aria-selected="tab === t.id"
            class="relative shrink-0 text-[13px] font-semibold tracking-[0.08em] whitespace-nowrap uppercase transition"
            :class="tab === t.id ? 'text-ink-950 after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-ink-900' : 'text-ink-500 hover:text-ink-950'"
            @click="tab = t.id"
          >
            {{ t.label }}
          </button>
        </div>

        <ModuleTopics v-if="tab === 'topics'" :topics="mod.topics" class="mt-2" />
        <div v-else-if="tab === 'docs'" class="mt-8">
          <p class="mb-6 leading-7 text-ink-600">Legislación y lecturas de apoyo para el estudio del módulo.</p>
          <DocumentList :documents="mod.documents" columns />
        </div>
        <div v-else class="mt-8">
          <p class="font-serif text-xl leading-9 text-ink-800">{{ mod.summary }}</p>
          <div class="mt-8"><SectionHead label="Condiciones" /></div>
          <ul class="mt-5 space-y-3 text-[15px] leading-7 text-ink-700">
            <li class="flex gap-3"><Check :size="18" class="mt-1 shrink-0" /> Ver el video completo, sin adelantar. Puede pausarlo y retomarlo.</li>
            <li class="flex gap-3"><Check :size="18" class="mt-1 shrink-0" /> Contestar la evaluación de opción múltiple. Las respuestas se guardan conforme avanza.</li>
            <li class="flex gap-3"><Check :size="18" class="mt-1 shrink-0" /> Obtener al menos {{ PASSING_SCORE }} de 100 puntos. Hay {{ MAX_ATTEMPTS }} intentos y cada uno requiere ver el video otra vez.</li>
            <li v-if="mod.number > 1" class="flex gap-3"><Check :size="18" class="mt-1 shrink-0" /> Haber acreditado el Módulo {{ roman(mod.number - 1) }}.</li>
          </ul>
          <RouterLink :to="{ name: 'course', params: { courseId: course.id } }" class="btn-outline mt-8">Contenido temático del curso <ArrowRight :size="16" /></RouterLink>
        </div>
      </section>
    </div>
  </div>
</template>
