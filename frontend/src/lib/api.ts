/**
 * Cliente de la API del backend (backend/app/main.py).
 * Usa exactamente los mismos endpoints y cuerpos que la versión anterior del frontend.
 */

export type Option = { id: number; letter: string; text: string };
export type Question = { id: number; number: number; text: string; options: Option[] };
export type ParticipantPayload = {
  first_name: string;
  paternal_surname: string;
  maternal_surname: string;
};

const API = import.meta.env.VITE_API_URL;

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, init);
  } catch {
    throw new ApiError('No fue posible conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.', 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = typeof data?.detail === 'string' ? data.detail : 'Ocurrió un error inesperado.';
    throw new ApiError(detail, response.status);
  }
  return data as T;
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const api = {
  questions: () => request<Question[]>('/questions'),

  startEvaluation: (participant: ParticipantPayload) =>
    request<{ evaluation_id: number; participant_id: number }>('/evaluations/start', json(participant)),

  markVideoCompleted: (evaluationId: number) =>
    request<{ video_completed: boolean }>(`/evaluations/${evaluationId}/video-completed`, { method: 'POST' }),

  finish: (evaluationId: number, answers: { question_id: number; option_id: number }[]) =>
    request<{ success: boolean; message: string }>(`/evaluations/${evaluationId}/finish`, json({ answers })),
};
