import { computed, ref } from 'vue';

/** Usuario autenticado (subconjunto de UserOut del backend 3.0.0). */
export type AuthUser = {
  id: number;
  first_name: string;
  paternal_surname: string;
  maternal_surname: string;
  email?: string;
  full_name?: string;
  sector?: { id: number; name: string } | null;
};

// Mismas claves que el proyecto publicado. sessionStorage: la sesión termina al cerrar la pestaña.
const TOKEN_KEY = 'fede_exam_token';
const USER_KEY = 'fede_exam_user';

function readUser(): AuthUser | null {
  try {
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    sessionStorage.removeItem(USER_KEY);
    return null;
  }
}

const token = ref<string | null>(sessionStorage.getItem(TOKEN_KEY));
const user = ref<AuthUser | null>(token.value ? readUser() : null);

const isAuthenticated = computed(() => !!token.value);
const fullName = computed(() =>
  user.value ? [user.value.first_name, user.value.paternal_surname, user.value.maternal_surname].filter(Boolean).join(' ') : '',
);
const initials = computed(() => (user.value ? `${user.value.first_name[0] ?? ''}${user.value.paternal_surname[0] ?? ''}`.toUpperCase() : ''));

function setSession(nextToken: string, nextUser: AuthUser) {
  const { id, first_name, paternal_surname, maternal_surname, email, sector } = nextUser;
  token.value = nextToken;
  user.value = { id, first_name, paternal_surname, maternal_surname, email, sector };
  sessionStorage.setItem(TOKEN_KEY, nextToken);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user.value));
}

function clearSession() {
  token.value = null;
  user.value = null;
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

export function useAuth() {
  return { token, user, isAuthenticated, fullName, initials, setSession, clearSession };
}
