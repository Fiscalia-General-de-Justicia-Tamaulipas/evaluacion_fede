import { computed, reactive, watch } from 'vue';
import type { ParticipantPayload } from './api';

/**
 * Estado de la sesión del participante.
 *
 * Se guarda en sessionStorage: sobrevive a una recarga accidental (por ejemplo,
 * a mitad del examen), pero se borra al cerrar la pestaña, lo que conviene en
 * equipos compartidos.
 */

export type ModuleProgress = {
  /** Segundo más avanzado reproducido; no se puede adelantar más allá. */
  watched: number;
  position: number;
  duration: number;
  videoDone: boolean;
  evaluationId: number | null;
  answers: Record<number, number>;
  current: number;
  completedAt: string | null;
};

type State = {
  participant: ParticipantPayload | null;
  progress: Record<string, ModuleProgress>;
};

const KEY = 'fede.session.v1';

function load(): State {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as State;
  } catch {
    /* almacenamiento no disponible o dañado */
  }
  return { participant: null, progress: {} };
}

const state = reactive<State>(load());

watch(
  state,
  (value) => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(value));
    } catch {
      /* modo privado sin almacenamiento: se trabaja solo en memoria */
    }
  },
  { deep: true },
);

const empty = (): ModuleProgress => ({
  watched: 0,
  position: 0,
  duration: 0,
  videoDone: false,
  evaluationId: null,
  answers: {},
  current: 0,
  completedAt: null,
});

export const moduleKey = (courseId: string, moduleId: string) => `${courseId}/${moduleId}`;

export type ModuleStatus = 'nuevo' | 'en-curso' | 'listo-para-evaluar' | 'evaluando' | 'concluido';

export const statusLabel: Record<ModuleStatus, string> = {
  nuevo: 'Sin iniciar',
  'en-curso': 'En curso',
  'listo-para-evaluar': 'Evaluación disponible',
  evaluando: 'Evaluación en curso',
  concluido: 'Concluido',
};

export function useSession() {
  const participant = computed(() => state.participant);
  const fullName = computed(() => {
    const p = state.participant;
    return p ? `${p.first_name} ${p.paternal_surname} ${p.maternal_surname}`.trim() : '';
  });
  const initials = computed(() => {
    const p = state.participant;
    return p ? `${p.first_name[0] ?? ''}${p.paternal_surname[0] ?? ''}`.toUpperCase() : '';
  });

  function signIn(p: ParticipantPayload) {
    state.participant = {
      first_name: p.first_name.trim(),
      paternal_surname: p.paternal_surname.trim(),
      maternal_surname: p.maternal_surname.trim(),
    };
  }

  /** Cierra la sesión y borra el avance local (no afecta lo registrado en el servidor). */
  function signOut() {
    state.participant = null;
    state.progress = {};
  }

  function progress(key: string): ModuleProgress {
    if (!state.progress[key]) state.progress[key] = empty();
    return state.progress[key];
  }

  function peek(key: string): ModuleProgress {
    return state.progress[key] ?? empty();
  }

  function status(key: string): ModuleStatus {
    const p = peek(key);
    if (p.completedAt) return 'concluido';
    if (p.evaluationId) return 'evaluando';
    if (p.videoDone) return 'listo-para-evaluar';
    if (p.watched > 0) return 'en-curso';
    return 'nuevo';
  }

  /** Porcentaje de avance del módulo: 70 % video, 30 % evaluación. */
  function percent(key: string): number {
    const p = peek(key);
    if (p.completedAt) return 100;
    const video = p.videoDone ? 1 : p.duration ? Math.min(p.watched / p.duration, 1) : 0;
    const exam = p.evaluationId ? 0.1 : 0;
    return Math.round((video * 0.7 + exam) * 100);
  }

  return { participant, fullName, initials, signIn, signOut, progress, peek, status, percent };
}
