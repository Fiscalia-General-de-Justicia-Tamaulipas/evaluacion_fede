<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Gauge,
  Lock,
  LoaderCircle,
  AlertTriangle,
} from '@lucide/vue';
import { formatTime } from '../lib/format';

/**
 * Reproductor con controles propios.
 *
 * - No permite adelantar más allá de lo ya reproducido (`watched`), salvo que
 *   `unlocked` sea true (video ya concluido). Sí permite retroceder.
 * - Reanuda en `position` y emite el avance para que el padre lo guarde.
 * - Emite `completed` solo cuando el video llega al final sin saltos.
 * - Cuenta los segundos realmente reproducidos (`played`), que el backend
 *   exige al registrar el video como visto (mínimo 10 s).
 */
const props = defineProps<{
  src: string;
  title: string;
  subtitle?: string;
  watched: number;
  position: number;
  unlocked: boolean;
  /** Segundos reproducidos acumulados en sesiones anteriores. */
  played?: number;
}>();

const emit = defineEmits<{
  progress: [value: { watched: number; position: number; duration: number; played: number }];
  completed: [value: { played: number }];
}>();

const RATES = [1, 1.25, 1.5];

const root = ref<HTMLDivElement>();
const video = ref<HTMLVideoElement>();
const bar = ref<HTMLDivElement>();

const playing = ref(false);
const started = ref(false);
const waiting = ref(false);
const failed = ref(false);
const current = ref(0);
const duration = ref(0);
const buffered = ref(0);
const maxWatched = ref(props.watched);
const played = ref(props.played ?? 0);
let lastTime = 0;
const muted = ref(false);
const volume = ref(1);
const rate = ref(1);
const rateOpen = ref(false);
const fullscreen = ref(false);
const controlsVisible = ref(true);
const hover = ref<{ x: number; time: number } | null>(null);
const blockedHint = ref(false);
const flash = ref<'play' | 'pause' | 'back' | null>(null);

const pct = (t: number) => (duration.value ? Math.min((t / duration.value) * 100, 100) : 0);
const limit = computed(() => (props.unlocked ? duration.value : maxWatched.value));

let hideTimer: number | undefined;
let lastEmit = 0;
let hintTimer: number | undefined;
let flashTimer: number | undefined;

function showControls() {
  controlsVisible.value = true;
  window.clearTimeout(hideTimer);
  if (playing.value) hideTimer = window.setTimeout(() => (controlsVisible.value = rateOpen.value), 2600);
}

function pulse(kind: 'play' | 'pause' | 'back') {
  flash.value = kind;
  window.clearTimeout(flashTimer);
  flashTimer = window.setTimeout(() => (flash.value = null), 500);
}

function toggle() {
  const v = video.value;
  if (!v) return;
  if (v.paused || v.ended) {
    void v.play().catch(() => {});
    pulse('play');
  } else {
    v.pause();
    pulse('pause');
  }
}

function seekTo(t: number) {
  const v = video.value;
  if (!v || !duration.value) return;
  const target = Math.max(0, Math.min(t, duration.value));
  if (!props.unlocked && target > maxWatched.value + 0.5) {
    v.currentTime = maxWatched.value;
    blockedHint.value = true;
    window.clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => (blockedHint.value = false), 2400);
    return;
  }
  v.currentTime = target;
}

function skip(seconds: number) {
  seekTo(current.value + seconds);
  if (seconds < 0) pulse('back');
  showControls();
}

function emitProgress(force = false) {
  const now = Date.now();
  if (!force && now - lastEmit < 2000) return;
  lastEmit = now;
  emit('progress', { watched: maxWatched.value, position: current.value, duration: duration.value, played: played.value });
}

// --- Eventos del <video> ---
function onLoaded() {
  const v = video.value!;
  duration.value = v.duration;
  const resume = Math.min(props.position, props.unlocked ? v.duration : maxWatched.value);
  if (resume > 1 && resume < v.duration - 1) v.currentTime = resume;
  lastTime = v.currentTime;
}
function onTime() {
  const v = video.value!;
  current.value = v.currentTime;
  // Segundos reproducidos: solo avance continuo (sin saltos ni búsquedas).
  const delta = v.currentTime - lastTime;
  if (!v.paused && !v.seeking && delta > 0 && delta <= 1.5) played.value += Math.min(delta, 1);
  lastTime = v.currentTime;
  // Solo cuenta como visto lo que se reproduce de forma continua.
  if (!v.seeking && v.currentTime <= maxWatched.value + 1.5) maxWatched.value = Math.max(maxWatched.value, v.currentTime);
  if (v.buffered.length) buffered.value = v.buffered.end(v.buffered.length - 1);
  emitProgress();
}
function onSeeking() {
  // Protege también contra controles nativos (pantalla completa en iPhone).
  const v = video.value!;
  if (!props.unlocked && v.currentTime > maxWatched.value + 1) v.currentTime = maxWatched.value;
  lastTime = v.currentTime;
}
function onPlay() {
  playing.value = true;
  started.value = true;
  showControls();
}
function onPause() {
  playing.value = false;
  controlsVisible.value = true;
  emitProgress(true);
}
function onEnded() {
  playing.value = false;
  controlsVisible.value = true;
  maxWatched.value = duration.value;
  emitProgress(true);
  emit('completed', { played: played.value });
}

// --- Barra de progreso (ratón, táctil y teclado) ---
function timeAt(clientX: number) {
  const r = bar.value!.getBoundingClientRect();
  return Math.min(Math.max((clientX - r.left) / r.width, 0), 1) * duration.value;
}
let dragging = false;
function onBarDown(e: PointerEvent) {
  dragging = true;
  bar.value!.setPointerCapture(e.pointerId);
  seekTo(Math.min(timeAt(e.clientX), limit.value));
}
function onBarMove(e: PointerEvent) {
  const r = bar.value!.getBoundingClientRect();
  hover.value = { x: Math.min(Math.max(e.clientX - r.left, 0), r.width), time: timeAt(e.clientX) };
  if (dragging) seekTo(Math.min(timeAt(e.clientX), limit.value));
  showControls();
}
function onBarUp(e: PointerEvent) {
  if (!dragging) return;
  dragging = false;
  const t = timeAt(e.clientX);
  if (t > limit.value + 0.5) seekTo(t); // muestra el aviso de bloqueo
}

// --- Volumen, velocidad y pantalla completa ---
function toggleMute() {
  if (!video.value) return;
  video.value.muted = !video.value.muted;
  muted.value = video.value.muted;
}
function setVolume(e: Event) {
  const v = Number((e.target as HTMLInputElement).value);
  volume.value = v;
  if (video.value) {
    video.value.volume = v;
    video.value.muted = v === 0;
    muted.value = v === 0;
  }
}
function setRate(r: number) {
  rate.value = r;
  if (video.value) video.value.playbackRate = r;
  rateOpen.value = false;
}
async function toggleFullscreen() {
  const el = root.value!;
  const v = video.value as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
  if (document.fullscreenElement) await document.exitFullscreen();
  else if (el.requestFullscreen) await el.requestFullscreen().catch(() => {});
  else v.webkitEnterFullscreen?.(); // iPhone
}
const onFsChange = () => (fullscreen.value = !!document.fullscreenElement);

// --- Interacción sobre el video ---
let lastTap = 0;
function onSurface(e: PointerEvent) {
  if (e.pointerType === 'mouse') return toggle();
  // Táctil: el primer toque muestra controles; doble toque a la izquierda retrocede 10 s.
  const now = Date.now();
  const r = root.value!.getBoundingClientRect();
  if (now - lastTap < 300 && e.clientX - r.left < r.width / 3) {
    skip(-10);
    lastTap = 0;
    return;
  }
  lastTap = now;
  if (!controlsVisible.value) showControls();
  else toggle();
}

function onKey(e: KeyboardEvent) {
  const keys: Record<string, () => void> = {
    ' ': toggle,
    k: toggle,
    ArrowLeft: () => skip(-5),
    ArrowRight: () => skip(5),
    j: () => skip(-10),
    m: toggleMute,
    f: toggleFullscreen,
  };
  const fn = keys[e.key];
  if (fn) {
    e.preventDefault();
    fn();
    showControls();
  }
}

function onVisibility() {
  if (document.hidden) emitProgress(true);
}

onMounted(() => {
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('visibilitychange', onVisibility);
});
onBeforeUnmount(() => {
  emitProgress(true);
  document.removeEventListener('fullscreenchange', onFsChange);
  document.removeEventListener('visibilitychange', onVisibility);
  [hideTimer, hintTimer, flashTimer].forEach((t) => window.clearTimeout(t));
});

defineExpose({ play: () => video.value?.play() });
</script>

<template>
  <div
    ref="root"
    tabindex="0"
    role="region"
    :aria-label="`Reproductor: ${title}`"
    class="group/player relative isolate aspect-video w-full overflow-hidden bg-black text-white outline-none select-none focus-visible:ring-4 focus-visible:ring-ink-400"
    :class="[fullscreen ? '' : 'sm:rounded-[3px]', playing && !controlsVisible ? 'cursor-none' : '']"
    @keydown="onKey"
    @pointermove="showControls"
    @mouseleave="playing && (controlsVisible = false)"
  >
    <video
      ref="video"
      :src="src"
      class="absolute inset-0 size-full object-contain"
      playsinline
      preload="metadata"
      @loadedmetadata="onLoaded"
      @timeupdate="onTime"
      @seeking="onSeeking"
      @play="onPlay"
      @pause="onPause"
      @ended="onEnded"
      @waiting="waiting = true"
      @playing="waiting = false"
      @canplay="waiting = false"
      @error="failed = true"
      @volumechange="muted = video!.muted"
    />

    <!-- Superficie de interacción -->
    <div class="absolute inset-0 z-10" @pointerup="onSurface" />

    <!-- Portada antes de reproducir -->
    <Transition name="page">
      <div v-if="!started && !failed" class="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-gradient-to-t from-black/90 via-black/50 to-black/25">
        <div class="bg-facets absolute inset-0" />
        <img src="/logo_fede.png" alt="" class="logo-invert absolute top-4 left-4 h-8 w-auto opacity-80 sm:top-6 sm:left-6 sm:h-11" />
        <button
          class="pointer-events-auto relative grid size-16 place-items-center rounded-full border border-white/60 bg-white/10 backdrop-blur-sm transition hover:bg-white hover:text-ink-950 sm:size-20"
          aria-label="Reproducir video"
          @click.stop="toggle"
        >
                    <Play :size="30" class="relative ml-1" fill="currentColor" />
        </button>
        <div class="absolute inset-x-0 bottom-0 p-4 sm:p-6">
          <p v-if="subtitle" class="text-[11px] font-semibold tracking-[0.22em] text-white/60 uppercase">{{ subtitle }}</p>
          <p class="mt-1 font-serif text-lg font-semibold sm:text-3xl">{{ title }}</p>
          <p v-if="position > 1" class="mt-1 text-xs text-white/70 sm:text-sm">Se reanudará en {{ formatTime(position) }}</p>
        </div>
      </div>
    </Transition>

    <!-- Indicadores centrales -->
    <div v-if="waiting && started" class="pointer-events-none absolute inset-0 z-20 grid place-items-center">
      <LoaderCircle :size="44" class="animate-spin text-white/90" />
    </div>
    <Transition name="page">
      <div v-if="flash && started" class="pointer-events-none absolute inset-0 z-20 grid place-items-center">
        <span class="grid size-16 place-items-center rounded-full bg-black/50 backdrop-blur">
          <Play v-if="flash === 'play'" :size="28" fill="currentColor" class="ml-1" />
          <Pause v-else-if="flash === 'pause'" :size="28" fill="currentColor" />
          <span v-else class="flex items-center gap-1 text-sm font-bold"><RotateCcw :size="20" />10</span>
        </span>
      </div>
    </Transition>
    <Transition name="page">
      <div v-if="blockedHint" class="pointer-events-none absolute top-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/75 px-4 py-2 text-xs font-medium whitespace-nowrap backdrop-blur sm:text-sm">
        <Lock :size="15" /> Solo puedes avanzar hasta donde ya has visto
      </div>
    </Transition>

    <!-- Error -->
    <div v-if="failed" class="absolute inset-0 z-40 grid place-items-center bg-ink-950 p-6 text-center">
      <div>
        <AlertTriangle :size="36" class="mx-auto text-white/70" />
        <p class="mt-3 font-semibold">No se pudo cargar el video.</p>
        <p class="mt-1 text-sm text-white/60">Revisa tu conexión y recarga la página.</p>
      </div>
    </div>

    <!-- Controles -->
    <div
      v-if="started"
      class="absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-3 pt-12 pb-2 transition duration-300 sm:px-5 sm:pb-3"
      :class="controlsVisible ? 'opacity-100' : 'pointer-events-none translate-y-2 opacity-0'"
    >
      <!-- Barra de progreso -->
      <div
        ref="bar"
        role="slider"
        tabindex="0"
        aria-label="Posición del video"
        :aria-valuemin="0"
        :aria-valuemax="Math.round(duration)"
        :aria-valuenow="Math.round(current)"
        :aria-valuetext="`${formatTime(current)} de ${formatTime(duration)}`"
        class="group/bar relative flex h-6 cursor-pointer touch-none items-center"
        @pointerdown.stop="onBarDown"
        @pointermove="onBarMove"
        @pointerup.stop="onBarUp"
        @pointerleave="hover = null"
        @keydown.left.stop.prevent="skip(-5)"
        @keydown.right.stop.prevent="skip(5)"
      >
        <div class="relative h-1 w-full overflow-hidden rounded-full bg-white/20 transition-[height] group-hover/bar:h-1.5">
          <div class="absolute inset-y-0 left-0 bg-white/25" :style="{ width: `${pct(buffered)}%` }" />
          <div class="absolute inset-y-0 left-0 bg-white/40" :style="{ width: `${pct(limit)}%` }" />
          <div class="absolute inset-y-0 left-0 bg-white" :style="{ width: `${pct(current)}%` }" />
        </div>
        <div
          class="absolute size-3.5 -translate-x-1/2 rounded-full bg-white shadow ring-4 ring-white/25 transition-transform group-hover/bar:scale-110"
          :style="{ left: `${pct(current)}%` }"
        />
        <div
          v-if="hover"
          class="absolute bottom-6 -translate-x-1/2 rounded-md px-2 py-1 text-xs font-semibold whitespace-nowrap"
          :class="hover.time > limit + 0.5 ? 'bg-ink-800 text-white/70' : 'bg-white text-ink-950'"
          :style="{ left: `${hover.x}px` }"
        >
          <span v-if="hover.time > limit + 0.5" class="flex items-center gap-1"><Lock :size="11" /> {{ formatTime(hover.time) }}</span>
          <span v-else>{{ formatTime(hover.time) }}</span>
        </div>
      </div>

      <div class="mt-1 flex items-center gap-1 sm:gap-2">
        <button class="grid size-10 place-items-center rounded-lg hover:bg-white/10" :aria-label="playing ? 'Pausar' : 'Reproducir'" @click="toggle">
          <Pause v-if="playing" :size="22" fill="currentColor" />
          <Play v-else :size="22" fill="currentColor" />
        </button>
        <button class="grid size-10 place-items-center rounded-lg hover:bg-white/10" aria-label="Retroceder 10 segundos" @click="skip(-10)">
          <RotateCcw :size="20" />
        </button>
        <div class="group/vol hidden items-center sm:flex">
          <button class="grid size-10 place-items-center rounded-lg hover:bg-white/10" :aria-label="muted ? 'Activar sonido' : 'Silenciar'" @click="toggleMute">
            <VolumeX v-if="muted || volume === 0" :size="20" />
            <Volume2 v-else :size="20" />
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            :value="muted ? 0 : volume"
            aria-label="Volumen"
            class="w-0 accent-white opacity-0 transition-all group-hover/vol:w-20 group-hover/vol:opacity-100 focus:w-20 focus:opacity-100"
            @input="setVolume"
          />
        </div>
        <span class="ml-1 text-xs font-medium font-semibold text-white/90 tabular-nums sm:text-sm">{{ formatTime(current) }} / {{ formatTime(duration) }}</span>

        <div class="relative ml-auto">
          <button class="flex h-10 items-center gap-1 rounded-lg px-2 text-sm font-semibold hover:bg-white/10" aria-label="Velocidad de reproducción" @click="rateOpen = !rateOpen">
            <Gauge :size="18" /> {{ rate }}×
          </button>
          <div v-if="rateOpen" class="absolute right-0 bottom-12 w-28 overflow-hidden rounded-xl bg-ink-900/95 py-1 shadow-xl ring-1 ring-white/10 backdrop-blur">
            <button
              v-for="r in RATES"
              :key="r"
              class="block w-full px-4 py-2 text-left text-sm hover:bg-white/10"
              :class="r === rate ? 'font-bold underline underline-offset-4' : 'text-white/70'"
              @click="setRate(r)"
            >
              {{ r }}×
            </button>
          </div>
        </div>
        <button class="grid size-10 place-items-center rounded-lg hover:bg-white/10" :aria-label="fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'" @click="toggleFullscreen">
          <Minimize v-if="fullscreen" :size="20" />
          <Maximize v-else :size="20" />
        </button>
      </div>
    </div>
  </div>
</template>
