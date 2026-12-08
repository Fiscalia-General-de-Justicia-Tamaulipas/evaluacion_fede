/**
 * Avance del participante, calculado por el backend (GET /api/modules/status).
 * Se comparte entre vistas y se vuelve a consultar al cambiar de pantalla.
 */
import { reactive, ref, watch } from 'vue';
import { api, type ModuleStatus } from './api';
import { useAuth } from './auth';
import { MAX_ATTEMPTS } from '../data/catalog';

const modules = ref<ModuleStatus[]>([]);
const loaded = ref(false);
const loading = ref(false);
const error = ref('');
let pending: Promise<void> | null = null;

const { isAuthenticated } = useAuth();
watch(isAuthenticated, (yes) => {
  if (!yes) {
    modules.value = [];
    loaded.value = false;
  }
});

async function refresh(): Promise<void> {
  if (!isAuthenticated.value) return;
  if (pending) return pending;
  loading.value = true;
  error.value = '';
  pending = api.modules
    .status()
    .then((data) => {
      modules.value = Array.isArray(data?.modules) ? data.modules : [];
      loaded.value = true;
    })
    .catch((e: Error) => {
      error.value = e.message;
    })
    .finally(() => {
      loading.value = false;
      pending = null;
    });
  return pending;
}

/** Estado de un módulo para la interfaz. */
export type ModuleState = 'sin-sesion' | 'bloqueado' | 'disponible' | 'en-curso' | 'acreditado' | 'agotado';

export const stateLabel: Record<ModuleState, string> = {
  'sin-sesion': 'Disponible',
  bloqueado: 'Bloqueado',
  disponible: 'Disponible',
  'en-curso': 'En curso',
  acreditado: 'Acreditado',
  agotado: 'Intentos agotados',
};

export function stateOf(s: ModuleStatus | undefined, authenticated: boolean): ModuleState {
  if (!authenticated || !s) return authenticated ? 'disponible' : 'sin-sesion';
  if (s.passed) return 'acreditado';
  if (s.in_progress) return 'en-curso';
  if (s.attempts_remaining === 0) return 'agotado';
  if (!s.available) return 'bloqueado';
  return 'disponible';
}

/**
 * Intentos utilizados, contando el que está abierto.
 *
 * El backend solo cuenta en `attempts` los intentos concluidos y no informa el
 * número del intento en curso. Sin esta suma, durante el tercer intento la
 * interfaz seguía mostrando «2 de 3».
 */
export function attemptsUsed(s: ModuleStatus | undefined): number {
  if (!s) return 0;
  return Math.min(s.attempts + (s.in_progress ? 1 : 0), MAX_ATTEMPTS);
}

export function useProgress() {
  const statusOf = (apiId: number) => modules.value.find((m) => m.module_id === apiId);
  return { modules, loaded, loading, error, refresh, statusOf };
}

// ---------------------------------------------------------------------------
// Posición del video (solo en el navegador), por evaluación: cada intento nuevo
// empieza de cero, como exige el backend.
// ---------------------------------------------------------------------------
export type VideoProgress = { position: number; watched: number; duration: number; played: number };
const VIDEO_KEY = 'fede.video.v2';
const videos = reactive<Record<string, VideoProgress>>(
  (() => {
    try {
      return JSON.parse(sessionStorage.getItem(VIDEO_KEY) ?? '{}');
    } catch {
      return {};
    }
  })(),
);
watch(videos, (v) => sessionStorage.setItem(VIDEO_KEY, JSON.stringify(v)), { deep: true });

export function videoProgress(evaluationId: number | string): VideoProgress {
  const key = String(evaluationId);
  if (!videos[key]) videos[key] = { position: 0, watched: 0, duration: 0, played: 0 };
  return videos[key];
}
