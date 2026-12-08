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

// ---------- Encuesta de satisfacción (rutas pendientes en el backend; ver lib/survey.ts) ----------
export type SurveyAnswer = { question_id: string; value: 1 | 2 | 3 | 4 | 5 };
export type SurveySubmission = {
  /** Identificador del curso en el catálogo del frontend (data/catalog.ts). */
  course_id: string;
  survey_version: number;
  answers: SurveyAnswer[];
  comments: string | null;
};
export type SurveyStatus = { completed: boolean; submitted_at: string | null };

// ---------- Administración ----------
export type AdminUser = {
  id: number;
  first_name: string;
  paternal_surname: string;
  maternal_surname: string;
  full_name: string;
  email: string;
  role: 'user' | 'admin';
  is_active: boolean;
  created_at: string;
  occupation: string | null;
  sector: string | null;
  municipality: string | null;
};
export type AdminEvaluationAnswer = {
  question_number: number;
  question: string;
  selected_letter: string;
  selected_text: string;
  is_correct: boolean;
};
export type AdminEvaluation = {
  id: number;
  user_id: number;
  user_name: string;
  email: string;
  module_id: number;
  module_name: string;
  attempt_number: number;
  status: 'completed' | 'in_progress' | 'voided';
  started_at: string;
  completed_at: string | null;
  score: number | null;
  answers: AdminEvaluationAnswer[];
};
export type AdminStats = {
  kpis: {
    users: number;
    active_users: number;
    active_admins: number;
    evaluations: number;
    completed_evaluations: number;
    certificates: number;
  };
  outcomes: { passed: number; not_passed: number };
  modules: { module_id: number; name: string; started: number; completed: number; passed: number; average_score: number }[];
  completion_trend: { date: string; completed: number }[];
  sector_distribution: { name: string; users: number }[];
  interpretation: { modules: string; trend: string; sectors: string };
};
export type AdminAuditEntry = {
  id: number;
  actor_user_id: number;
  target_user_id: number | null;
  evaluation_id: number | null;
  module_id: number | null;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
};
export type AdminCreatePayload = {
  first_name: string;
  paternal_surname: string;
  maternal_surname: string;
  email: string;
  curp: string;
  password: string;
};
export type AdminUserUpdate = {
  first_name: string;
  paternal_surname: string;
  maternal_surname: string;
  email: string;
  role: 'user' | 'admin';
  is_active: boolean;
  confirm: true;
  reason: string;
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
  // Aún no existen en el backend. Solo se usan con VITE_SURVEY_API=true (lib/survey.ts).
  surveys: {
    status: (courseId: string) => request<SurveyStatus>('GET', `/surveys/status?course_id=${q(courseId)}`),
    submit: (payload: SurveySubmission) => request<SurveyStatus>('POST', '/surveys', payload),
  },
  admin: {
    access: () => request<{ is_admin: boolean }>('GET', '/admin/access'),
    stats: () => request<AdminStats>('GET', '/admin/stats'),
    users: (params: URLSearchParams) => request<{ users: AdminUser[]; total: number }>('GET', `/admin/users?${params}`),
    createAdmin: (payload: AdminCreatePayload) => request<AdminUser>('POST', '/admin/users', payload),
    updateUser: (id: number, payload: AdminUserUpdate) => request<AdminUser>('PATCH', `/admin/users/${q(id)}`, payload),
    resetAttempts: (userId: number, moduleId: number, reason: string) =>
      request<{ invalidated_attempts: number; certificate_revoked: boolean }>(
        'POST',
        `/admin/users/${q(userId)}/modules/${q(moduleId)}/reset-attempts`,
        { confirm: true, reason },
      ),
    reissueCertificate: (userId: number, reason: string) =>
      request<CertificateData>('POST', `/admin/users/${q(userId)}/certificate/reissue`, { confirm: true, reason }),
    evaluations: (params: URLSearchParams) =>
      request<{ evaluations: AdminEvaluation[]; total: number }>('GET', `/admin/evaluations?${params}`),
    auditLogs: (params: URLSearchParams) => request<{ logs: AdminAuditEntry[] }>('GET', `/admin/audit-logs?${params}`),
  },
};
