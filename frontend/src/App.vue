<script setup lang="ts">
import { ref, watch } from 'vue';
import Login from './views/auth/LoginView.vue';
import Register from './views/auth/RegisterView.vue';
import PasswordRecovery from './views/auth/PasswordRecoveryView.vue';
import CourseCatalog from './views/courses/CourseCatalogView.vue';
import ExamFlow from './views/exams/ExamFlowView.vue';
import ModulePanel from './views/modules/ModulePanelView.vue';
import ExamModule from './views/exams/ExamModuleView.vue';
import AdminPanelView from './views/admin/AdminPanelView.vue';
import { useAuth } from './services/auth';

const { isAuthenticated, apiFetch } = useAuth();
const resetToken = ref(new URLSearchParams(window.location.search).get('reset_token') || '');
const authView = ref<'login' | 'register' | 'forgot' | 'recovery'>(resetToken.value ? 'recovery' : 'login');
const selectedCourse = ref(false);
const selectedModule = ref<number | null>(null);
const authNotice = ref('');
const adminAccessState = ref<'checking' | 'admin' | 'user' | 'error'>(
  isAuthenticated.value ? 'checking' : 'user',
);
const adminAccessError = ref('');

async function verifyAdminAccess() {
  if (!isAuthenticated.value || resetToken.value) {
    adminAccessState.value = 'user';
    return;
  }

  adminAccessState.value = 'checking';
  adminAccessError.value = '';
  try {
    const response = await apiFetch('/api/admin/access');
    if (response.status === 403) {
      adminAccessState.value = 'user';
      return;
    }
    if (response.status === 401) {
      adminAccessState.value = 'user';
      return;
    }
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(data?.detail || 'No se pudo verificar el acceso administrativo.');
    }
    adminAccessState.value = data?.is_admin === true ? 'admin' : 'user';
  } catch (cause) {
    adminAccessError.value = cause instanceof Error
      ? cause.message
      : 'No se pudo verificar el acceso administrativo.';
    adminAccessState.value = 'error';
  }
}

function registrationSucceeded() {
  authNotice.value = 'Tu registro se completó. Ahora puedes iniciar sesión.';
  authView.value = 'login';
}

function clearResetLink() {
  const url = new URL(window.location.href);
  url.searchParams.delete('reset_token');
  window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);
  resetToken.value = '';
}

function returnToLogin() {
  clearResetLink();
  authView.value = 'login';
}

function passwordResetCompleted() {
  clearResetLink();
  authNotice.value = 'Tu contraseña se actualizó. Ya puedes iniciar sesión.';
  authView.value = 'login';
}

watch(isAuthenticated, async (authenticated) => {
  if (authenticated) {
    selectedCourse.value = false;
    selectedModule.value = null;
  } else {
    authNotice.value = '';
  }
  await verifyAdminAccess();
}, { immediate: true });
</script>

<template>
  <a href="#main-content" class="sr-only z-[100] rounded-md bg-white px-4 py-3 font-semibold text-[#202020] focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus-visible:outline">Saltar al contenido principal</a>
  <AdminPanelView
    v-if="!resetToken && isAuthenticated && adminAccessState === 'admin'"
    key="admin-panel"
  />
  <CourseCatalog
    v-else-if="!resetToken && isAuthenticated && adminAccessState === 'user' && !selectedCourse"
    key="courses"
    @select-course="selectedCourse = true"
  />
  <ModulePanel
    v-else-if="!resetToken && isAuthenticated && adminAccessState === 'user' && selectedModule === null"
    key="modules"
    @select-module="selectedModule = $event"
    @back-courses="selectedCourse = false"
  />
  <ExamFlow
    v-else-if="!resetToken && isAuthenticated && adminAccessState === 'user' && selectedModule === 1"
    key="exam-1"
    @back="selectedModule = null"
  />
  <ExamModule
    v-else-if="!resetToken && isAuthenticated && adminAccessState === 'user' && selectedModule !== null"
    :key="`exam-${selectedModule}`"
    :module-id="selectedModule"
    @back="selectedModule = null"
  />
  <section v-else-if="!resetToken && isAuthenticated && adminAccessState === 'checking'" class="mx-auto grid min-h-[50vh] max-w-lg place-items-center px-6 text-center" role="status">
    <p class="text-lg font-semibold text-[var(--color-brand-900)]">Verificando acceso…</p>
  </section>
  <section v-else-if="!resetToken && isAuthenticated && adminAccessState === 'error'" class="mx-auto grid min-h-[50vh] max-w-lg place-items-center px-6 text-center" role="alert">
    <div>
      <p class="text-lg font-bold text-[var(--color-brand-900)]">No se pudo verificar tu acceso</p>
      <p class="mt-2 text-sm text-[var(--color-muted)]">{{ adminAccessError }}</p>
      <button type="button" class="mt-4 min-h-11 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-4 text-sm font-semibold" @click="verifyAdminAccess">Reintentar</button>
    </div>
  </section>
  <Login v-else-if="authView === 'login'" key="login" :notice="authNotice" @go-register="authView = 'register'; authNotice = ''" @go-forgot="authView = 'forgot'; authNotice = ''" />
  <Register v-else-if="authView === 'register'" key="register" @go-login="authView = 'login'" @success="registrationSucceeded" />
  <PasswordRecovery v-else key="password-recovery" :reset-token="authView === 'recovery' ? resetToken : ''" @go-login="returnToLogin" @reset-complete="passwordResetCompleted" />
</template>
