import { ref, watch } from 'vue';
import { api, ApiError } from './api';
import { useAuth } from './auth';

/**
 * Acceso administrativo. El rol que guarda el navegador es solo informativo:
 * el backend lo confirma en /api/admin/access y vuelve a validarlo en cada operación.
 */
type AdminAccessState = 'unknown' | 'checking' | 'admin' | 'user';

const state = ref<AdminAccessState>('unknown');
let pending: Promise<boolean> | null = null;
let checkedToken: string | null = null;

const { token } = useAuth();
watch(token, () => {
  state.value = 'unknown';
  pending = null;
  checkedToken = null;
});

async function check(): Promise<boolean> {
  if (!token.value) {
    state.value = 'user';
    return false;
  }
  if (checkedToken === token.value && (state.value === 'admin' || state.value === 'user')) return state.value === 'admin';
  if (pending) return pending;

  const requestedFor = token.value;
  state.value = 'checking';
  pending = api.admin
    .access()
    .then((data): boolean | null => data.is_admin === true)
    .catch((e): boolean | null => {
      // 401/403: no es administrador. Error de red o del servidor: no se concede
      // el acceso ahora, pero se vuelve a consultar en el siguiente intento.
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return false;
      return null;
    })
    .then((result) => {
      if (token.value === requestedFor) {
        state.value = result === null ? 'unknown' : result ? 'admin' : 'user';
        checkedToken = result === null ? null : requestedFor;
      }
      pending = null;
      return result === true;
    });
  return pending;
}

export function useAdminAccess() {
  return { state, check };
}
