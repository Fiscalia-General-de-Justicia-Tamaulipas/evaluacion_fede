/**
 * Cliente de la API del backend 3.0.0 (FastAPI).
 *
 * VITE_API_URL es la URL base del backend, p. ej. http://172.23.6.130:8007
 * (si termina en /api también funciona). Todas las rutas empiezan con /api.
 * Las rutas protegidas envían el token como «Authorization: Bearer …».
 */
import { useAuth, type AuthUser } from './auth';

const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '').replace(/\/api$/, '');

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** Se llama cuando el backend responde 401 en una ruta protegida (sesión vencida). */
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

function messageFrom(data: unknown, status: number): string {
  const detail = (data as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const first = detail[0] as { msg?: string } | string | undefined;
    if (typeof first === 'string') return first;
    if (first?.msg) return first.msg.replace(/^Value error, /, '');
  }
  if (status >= 500) return 'El servidor no pudo completar la solicitud. Inténtelo más tarde.';
  return 'No se pudo completar la solicitud.';
}

async function request<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
  const { token, clearSession } = useAuth();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && token.value) headers.Authorization = `Bearer ${token.value}`;

  let response: Response;
  try {
    response = await fetch(`${BASE}/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError('No fue posible conectar con el servidor. Revise su conexión e inténtelo de nuevo.', 0);
  }
  const data = await response.json().catch(() => null);
  if (response.status === 401 && auth && token.value) {
    clearSession();
    onUnauthorized?.();
  }
  if (!response.ok) throw new ApiError(messageFrom(data, response.status), response.status);
  return data as T;
}

// ---------- Tipos de la API ----------
export type CatalogItem = { id: number; name: string };
export type Municipality = { id: number; state_id: number; name: string; code: string | null; is_other: boolean };
export type TokenOut = { access_token: string; token_type?: string; user: AuthUser };

export type RegisterPayload = {
  first_name: string;
  paternal_surname: string;
  maternal_surname: string;
  email: string;
  password: string;
  curp: string;
  state_id: number;
  municipality_id: number;
  municipality_other?: string | null;
  municipality_other_state?: string | null;
  gender_id?: number | null;
  gender_other?: string | null;
  age_range_id?: number | null;
  occupation_id?: number | null;
  occupation_other?: string | null;
  sector_id?: number | null;
  indigenous_id?: number | null;
  afro_mexican_id?: number | null;
  disability_id?: number | null;
  lgbtttiq_id?: number | null;
  education_level_id?: number | null;
};

export type Option = { id: number; letter: string; text: string };
export type Question = { id: number; number: number; text: string; options: Option[] };

export type ModuleStatus = {
  module_id: number;
  name: string;
  attempts: number;
  attempts_remaining: number;
  best_score: number | null;
  passed: boolean;
  in_progress: boolean;
  questions_available: boolean;
  available: boolean;
};

export type SavedAnswer = { question_id: number; option_id: number };

export type EvaluationStart = {
  evaluation_id: number;
  video_session_nonce: string;
  video_completed: boolean;
  answers?: SavedAnswer[];
  question_order?: number[];
  current_question?: number;
  attempt_number?: number;
};

export type CurrentEvaluation = {
  has_evaluation: boolean;
  evaluation?: {
    id: number;
    completed: boolean;
    video_completed: boolean;
    video_session_nonce?: string | null;
    answers?: SavedAnswer[];
    question_order?: number[];
    current_question?: number;
    score?: number | null;
    correct?: number | null;
    total_questions?: number | null;
    passed?: boolean;
    attempt_number?: number;
    attempts_remaining?: number;
  } | null;
};

export type FinishResult = { score: number; correct: number; total: number; passed: boolean; attempt_number: number };
export type CertificateData = { folio: string; user_name: string; course_name: string; issued_at: string };
export type CertificateVerification = {
  valid: boolean;
  message?: string;
  folio?: string;
  issued_at?: string;
  user_name?: string;
  municipality?: string | null;
  sector?: string | null;
  course?: { name: string };
};

const q = encodeURIComponent;

export const api = {
  auth: {
    login: (email: string, password: string) => request<TokenOut>('POST', '/auth/login', { email, password }, false),
    register: (payload: RegisterPayload) => request<{ message: string }>('POST', '/auth/register', payload, false),
    verifyEmail: (email: string, code: string) => request<TokenOut>('POST', '/auth/verify-email', { email, code }, false),
    resendCode: (email: string) => request<{ message: string }>('POST', '/auth/verification/resend', { email }, false),
    forgotPassword: (email: string) => request<{ message: string }>('POST', '/auth/password/forgot', { email }, false),
    resetPassword: (token: string, newPassword: string) =>
      request<{ message: string }>('POST', '/auth/password/reset', { token, new_password: newPassword }, false),
    me: () => request<AuthUser>('GET', '/auth/me'),
    logout: () => request<unknown>('POST', '/auth/logout'),
  },
  catalogs: {
    states: () => request<CatalogItem[]>('GET', '/catalogs/states', undefined, false),
    municipalities: (stateId: number) => request<Municipality[]>('GET', `/catalogs/municipalities?state_id=${q(stateId)}`, undefined, false),
    genders: () => request<CatalogItem[]>('GET', '/catalogs/genders', undefined, false),
    ageRanges: () => request<CatalogItem[]>('GET', '/catalogs/age-ranges', undefined, false),
    occupations: () => request<CatalogItem[]>('GET', '/catalogs/occupations', undefined, false),
    sectors: () => request<CatalogItem[]>('GET', '/catalogs/sectors', undefined, false),
    yesNo: () => request<CatalogItem[]>('GET', '/catalogs/yes-no', undefined, false),
    educationLevels: () => request<CatalogItem[]>('GET', '/catalogs/education-levels', undefined, false),
  },
  modules: {
    status: () => request<{ modules: ModuleStatus[] }>('GET', '/modules/status'),
  },
  questions: (moduleId: number) => request<Question[]>('GET', `/questions?module_id=${q(moduleId)}`),
  evaluations: {
    current: (moduleId: number) => request<CurrentEvaluation>('GET', `/evaluations/current?module_id=${q(moduleId)}`),
    start: (moduleId: number) => request<EvaluationStart>('POST', `/evaluations/start?module_id=${q(moduleId)}`),
    videoCompleted: (id: number, nonce: string, playedSeconds: number) =>
      request<unknown>('POST', `/evaluations/${id}/video-completed`, { nonce, played_seconds: playedSeconds }),
    saveAnswer: (id: number, questionId: number, optionId: number) =>
      request<unknown>('PUT', `/evaluations/${id}/answers`, { question_id: questionId, option_id: optionId }),
    saveProgress: (id: number, currentQuestion: number) =>
      request<unknown>('PUT', `/evaluations/${id}/progress`, { current_question: currentQuestion }),
    // Las respuestas ya se guardaron una por una; el backend 3.0.0 acepta la lista vacía.
    finish: (id: number) => request<FinishResult>('POST', `/evaluations/${id}/finish`, { answers: [] }),
  },
  certificates: {
    generate: () => request<CertificateData>('POST', '/certificates/generate'),
    verify: (folio: string) => request<CertificateVerification>('GET', `/certificates/verify/${q(folio)}`, undefined, false),
  },
};
