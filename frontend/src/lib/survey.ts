/**
 * Encuesta de satisfacción: quién la respondió y el borrador en curso.
 *
 * ESTADO ACTUAL: maqueta de frontend. Nada sale del navegador. Al «enviar», la
 * respuesta se guarda en localStorage (clave fede.survey.v1) y con eso se
 * habilita la constancia. Sirve para recorrer el flujo completo, pero no es un
 * control real: en otro equipo, o al borrar el almacenamiento, la encuesta se
 * pide de nuevo, y la API de constancias todavía no la exige.
 *
 * INTEGRACIÓN CON EL BACKEND
 * 1. Exponer las dos rutas declaradas en lib/api.ts (`api.surveys`):
 *      GET  /api/surveys/status?course_id=…  → { completed, submitted_at }
 *      POST /api/surveys   ← SurveySubmission → { completed: true, submitted_at }
 *    POST responde 409 si el participante ya la envió.
 * 2. Hacer que POST /api/certificates/generate rechace la solicitud cuando falte
 *    la encuesta. La compuerta de la interfaz es de cortesía; la regla debe
 *    vivir en el servidor.
 * 3. Definir VITE_SURVEY_API=true. Este archivo deja de usar localStorage y
 *    llama a la API; las vistas no cambian.
 */
import { computed, reactive, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { api, type ApiError, type SurveyStatus, type SurveySubmission } from './api';
import { useAuth } from './auth';
import { SURVEY_COMMENTS_MAX, SURVEY_VERSION, surveyQuestions, type SurveyScaleValue } from '../data/survey';

const REMOTE = import.meta.env.VITE_SURVEY_API === 'true';

function readJson<T>(storage: Storage, key: string): T | null {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Almacén local: sustituye al backend mientras VITE_SURVEY_API no está activo.
// ---------------------------------------------------------------------------
const LOCAL_KEY = 'fede.survey.v1';
type LocalStore = Record<string, SurveySubmission & { submitted_at: string }>;

function localStatus(key: string): SurveyStatus {
  const saved = readJson<LocalStore>(localStorage, LOCAL_KEY)?.[key];
  return { completed: !!saved, submitted_at: saved?.submitted_at ?? null };
}

function localSubmit(key: string, payload: SurveySubmission): SurveyStatus {
  const submitted_at = new Date().toISOString();
  try {
    const store = readJson<LocalStore>(localStorage, LOCAL_KEY) ?? {};
    store[key] = { ...payload, submitted_at };
    localStorage.setItem(LOCAL_KEY, JSON.stringify(store));
  } catch {
    // Sin almacenamiento disponible, la encuesta cuenta solo durante esta visita.
  }
  return { completed: true, submitted_at };
}

// ---------------------------------------------------------------------------
// Estado compartido entre vistas, por participante y curso.
// ---------------------------------------------------------------------------
const statuses = reactive<Record<string, SurveyStatus>>({});
const pending = new Map<string, Promise<void>>();

/** Respuestas sin enviar. Se conservan en la pestaña para poder retomar la encuesta. */
export type SurveyDraft = { answers: Record<string, SurveyScaleValue>; comments: string };
const DRAFT_KEY = 'fede.survey.draft.v1';
const drafts = reactive<Record<string, SurveyDraft>>(readJson(sessionStorage, DRAFT_KEY) ?? {});
watch(
  drafts,
  (d) => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch {
      // El borrador se pierde al recargar; la encuesta se puede responder igual.
    }
  },
  { deep: true },
);

const { isAuthenticated, user } = useAuth();
watch(isAuthenticated, (yes) => {
  if (yes) return;
  for (const k of Object.keys(statuses)) delete statuses[k];
  for (const k of Object.keys(drafts)) delete drafts[k];
});

export function useSurvey(courseId: MaybeRefOrGetter<string>) {
  const key = computed(() => `${user.value?.id ?? 0}:${toValue(courseId)}`);

  // Sin backend el estado está disponible de inmediato.
  watch(
    key,
    (k) => {
      if (!REMOTE && !statuses[k]) statuses[k] = localStatus(k);
    },
    { immediate: true },
  );

  const completed = computed(() => !!statuses[key.value]?.completed);
  const submittedAt = computed(() => statuses[key.value]?.submitted_at ?? null);
  /** Hay respuestas guardadas sin enviar. */
  const started = computed(() => Object.keys(drafts[key.value]?.answers ?? {}).length > 0);

  /** Consulta si el participante ya respondió. Con backend, rechaza si la consulta falla. */
  async function load(): Promise<void> {
    const k = key.value;
    if (!REMOTE) {
      if (!statuses[k]?.completed) statuses[k] = localStatus(k);
      return;
    }
    if (!isAuthenticated.value) return;
    let request = pending.get(k);
    if (!request) {
      request = api.surveys
        .status(toValue(courseId))
        .then((s) => {
          statuses[k] = { completed: !!s?.completed, submitted_at: s?.submitted_at ?? null };
        })
        .finally(() => pending.delete(k));
      pending.set(k, request);
    }
    return request;
  }

  /** Borrador del participante para este curso; se crea al abrir la encuesta. */
  function openDraft(): SurveyDraft {
    if (!drafts[key.value]) drafts[key.value] = { answers: {}, comments: '' };
    return drafts[key.value];
  }

  async function submit(): Promise<void> {
    const k = key.value;
    const draft = drafts[k];
    if (!draft || surveyQuestions.some((q) => draft.answers[q.id] == null)) throw new Error('Faltan reactivos por valorar.');

    const payload: SurveySubmission = {
      course_id: toValue(courseId),
      survey_version: SURVEY_VERSION,
      answers: surveyQuestions.map((q) => ({ question_id: q.id, value: draft.answers[q.id] })),
      comments: draft.comments.trim().slice(0, SURVEY_COMMENTS_MAX) || null,
    };

    if (REMOTE) {
      try {
        const saved = await api.surveys.submit(payload);
        statuses[k] = { completed: true, submitted_at: saved?.submitted_at ?? new Date().toISOString() };
      } catch (e) {
        // Ya registrada (por ejemplo, desde otra pestaña): cuenta como respondida.
        if ((e as ApiError).status !== 409) throw e;
        statuses[k] = { completed: true, submitted_at: null };
        void load().catch(() => undefined);
      }
    } else {
      statuses[k] = localSubmit(k, payload);
    }
    delete drafts[k];
  }

  return { completed, submittedAt, started, load, openDraft, submit };
}
