<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { Activity, BarChart3, BookOpenCheck, FileText, Shield, Users } from 'lucide-vue-next';
import { useAuth } from '../../services/auth';
import { generateCourseCertificate, type CertificateIssueData } from '../../services/certificate';
import BaseAlert from '../../components/ui/BaseAlert.vue';
import InstitutionalHeader from '../../components/layout/InstitutionalHeader.vue';

type AdminUser = {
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

type EvaluationAnswer = {
  question_number: number;
  question: string;
  selected_letter: string;
  selected_text: string;
  is_correct: boolean;
};

type EvaluationRow = {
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
  answers: EvaluationAnswer[];
};

type ModuleStats = {
  module_id: number;
  name: string;
  started: number;
  completed: number;
  passed: number;
  average_score: number;
};

type DashboardStats = {
  kpis: {
    users: number;
    active_users: number;
    active_admins: number;
    evaluations: number;
    completed_evaluations: number;
    certificates: number;
  };
  outcomes: { passed: number; not_passed: number };
  modules: ModuleStats[];
  completion_trend: { date: string; completed: number }[];
  sector_distribution: { name: string; users: number }[];
  interpretation: { modules: string; trend: string; sectors: string };
};

type AuditEntry = {
  id: number;
  actor_user_id: number;
  target_user_id: number | null;
  evaluation_id: number | null;
  module_id: number | null;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
};
type AdminTab = 'stats' | 'accounts' | 'answers' | 'audit';

const { apiFetch, logout, fullName } = useAuth();
const tab = ref<AdminTab>('stats');
const stats = ref<DashboardStats | null>(null);
const users = ref<AdminUser[]>([]);
const evaluations = ref<EvaluationRow[]>([]);
const auditEntries = ref<AuditEntry[]>([]);
const loadingStats = ref(false);
const loadingUsers = ref(false);
const loadingEvaluations = ref(false);
const loadingAudit = ref(false);
const actionLoading = ref(false);
const page = ref(1);
const totalEvaluations = ref(0);
const accountPage = ref(1);
const totalUsers = ref(0);
const accountQuery = ref('');
const roleFilter = ref<'all' | 'admin' | 'user'>('all');
const activeFilter = ref<'all' | 'active' | 'inactive'>('all');
const answerQuery = ref('');
const moduleFilter = ref('');
const statusFilter = ref<'all' | 'completed' | 'in_progress' | 'voided'>('all');
const dateFrom = ref('');
const dateTo = ref('');
const expandedEvaluationId = ref<number | null>(null);
const selectedUser = ref<AdminUser | null>(null);
const certificateForDownload = ref<CertificateIssueData | null>(null);
const certificateDownloadError = ref('');
const error = ref('');
const actionMessage = ref('');
const resetMessage = ref('');
const certificateMessage = ref('');
const createError = ref('');
const createMessage = ref('');
const actionReason = ref('');
const updateReason = ref('');

const createForm = ref({
  first_name: '',
  paternal_surname: '',
  maternal_surname: '',
  email: '',
  curp: '',
  password: '',
});
const userDraft = ref({
  first_name: '',
  paternal_surname: '',
  maternal_surname: '',
  email: '',
  role: 'user' as 'admin' | 'user',
  is_active: true,
});
const resetModule = ref(1);

const passTotal = computed(() => stats.value?.outcomes.passed ?? 0);
const failTotal = computed(() => stats.value?.outcomes.not_passed ?? 0);
const outcomeTotal = computed(() => passTotal.value + failTotal.value);
const passPercent = computed(() => outcomeTotal.value ? passTotal.value / outcomeTotal.value * 100 : 0);
const outcomeStyle = computed(() => ({
  background: `conic-gradient(var(--color-brand-900) ${passPercent.value}%, var(--color-brand-100) 0)`,
}));
const trendPoints = computed(() => {
  const values = stats.value?.completion_trend ?? [];
  if (!values.length) return '';
  const max = Math.max(...values.map(item => item.completed), 1);
  return values.map((item, index) => {
    const x = values.length === 1 ? 400 : 12 + index * (776 / (values.length - 1));
    const y = 188 - item.completed / max * 168;
    return `${x},${y}`;
  }).join(' ');
});
const maxSectorUsers = computed(() => Math.max(...(stats.value?.sector_distribution.map(item => item.users) ?? [1]), 1));

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await apiFetch(path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.detail || 'No se pudo completar la solicitud.');
  }
  return data as T;
}

async function loadStats() {
  loadingStats.value = true;
  error.value = '';
  try {
    stats.value = await request<DashboardStats>('/api/admin/stats');
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'No se pudieron cargar las estadísticas.';
  } finally {
    loadingStats.value = false;
  }
}

async function loadUsers() {
  loadingUsers.value = true;
  error.value = '';
  try {
    const params = new URLSearchParams({
      q: accountQuery.value,
      role: roleFilter.value,
      active: activeFilter.value,
      page: String(accountPage.value),
      page_size: '20',
    });
    const data = await request<{ users: AdminUser[]; total: number }>(`/api/admin/users?${params}`);
    users.value = data.users;
    totalUsers.value = data.total;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'No se pudieron consultar las cuentas.';
  } finally {
    loadingUsers.value = false;
  }
}

async function loadEvaluations(nextPage = 1) {
  loadingEvaluations.value = true;
  error.value = '';
  page.value = nextPage;
  try {
    const params = new URLSearchParams({
      page: String(page.value),
      page_size: '20',
      status: statusFilter.value,
      q: answerQuery.value,
    });
    if (moduleFilter.value) params.set('module_id', moduleFilter.value);
    if (dateFrom.value) params.set('date_from', dateFrom.value);
    if (dateTo.value) params.set('date_to', dateTo.value);
    const data = await request<{ evaluations: EvaluationRow[]; total: number }>(
      `/api/admin/evaluations?${params}`,
    );
    evaluations.value = data.evaluations;
    totalEvaluations.value = data.total;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'No se pudieron consultar las evaluaciones.';
  } finally {
    loadingEvaluations.value = false;
  }
}

async function loadAudit() {
  loadingAudit.value = true;
  error.value = '';
  try {
    const params = new URLSearchParams({ page: '1', page_size: '50' });
    auditEntries.value = (await request<{ logs: AuditEntry[] }>(`/api/admin/audit-logs?${params}`)).logs;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'No se pudo consultar la auditoría.';
  } finally {
    loadingAudit.value = false;
  }
}

function openUser(user: AdminUser) {
  selectedUser.value = user;
  userDraft.value = {
    first_name: user.first_name,
    paternal_surname: user.paternal_surname,
    maternal_surname: user.maternal_surname,
    email: user.email,
    role: user.role,
    is_active: user.is_active,
  };
  updateReason.value = '';
  actionMessage.value = '';
  resetMessage.value = '';
  certificateMessage.value = '';
  certificateForDownload.value = null;
  certificateDownloadError.value = '';
}

async function createAdmin() {
  actionLoading.value = true;
  createError.value = '';
  createMessage.value = '';
  try {
    await request('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({ ...createForm.value, curp: createForm.value.curp.toUpperCase() }),
    });
    createForm.value = { first_name: '', paternal_surname: '', maternal_surname: '', email: '', curp: '', password: '' };
    createMessage.value = 'La cuenta administradora se creó correctamente.';
    await Promise.all([loadUsers(), loadStats(), loadAudit()]);
  } catch (cause) {
    createError.value = cause instanceof Error ? cause.message : 'No se pudo crear el administrador.';
  } finally {
    actionLoading.value = false;
  }
}

async function saveUser() {
  if (!selectedUser.value) return;
  actionLoading.value = true;
  actionMessage.value = '';
  error.value = '';
  try {
    await request(`/api/admin/users/${selectedUser.value.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        ...userDraft.value,
        confirm: true,
        reason: updateReason.value,
      }),
    });
    actionMessage.value = 'Los datos de la cuenta se actualizaron.';
    await Promise.all([loadUsers(), loadStats(), loadAudit()]);
    const updated = users.value.find(item => item.id === selectedUser.value?.id);
    if (updated) openUser(updated);
  } catch (cause) {
    actionMessage.value = cause instanceof Error ? cause.message : 'No se pudo actualizar la cuenta.';
  } finally {
    actionLoading.value = false;
  }
}

async function resetAttempts() {
  if (!selectedUser.value) return;
  actionLoading.value = true;
  resetMessage.value = '';
  try {
    const result = await request<{ invalidated_attempts: number; certificate_revoked: boolean }>(
      `/api/admin/users/${selectedUser.value.id}/modules/${resetModule.value}/reset-attempts`,
      {
        method: 'POST',
        body: JSON.stringify({ confirm: true, reason: actionReason.value }),
      },
    );
    resetMessage.value = `Se invalidaron ${result.invalidated_attempts} intentos.${result.certificate_revoked ? ' La constancia de curso también quedó revocada.' : ''}`;
    actionReason.value = '';
    await Promise.all([loadStats(), loadAudit(), loadEvaluations()]);
  } catch (cause) {
    resetMessage.value = cause instanceof Error ? cause.message : 'No se pudieron restablecer los intentos.';
  } finally {
    actionLoading.value = false;
  }
}

async function reissueCertificate() {
  if (!selectedUser.value) return;
  actionLoading.value = true;
  certificateMessage.value = '';
  try {
    const certificate = await request<CertificateIssueData>(
      `/api/admin/users/${selectedUser.value.id}/certificate/reissue`,
      {
        method: 'POST',
        body: JSON.stringify({ confirm: true, reason: actionReason.value }),
      },
    );
    certificateForDownload.value = certificate;
    certificateMessage.value = `Constancia reemitida. Folio vigente: ${certificate.folio}.`;
    actionReason.value = '';
    await downloadCertificate();
    await Promise.all([loadStats(), loadAudit()]);
  } catch (cause) {
    certificateMessage.value = cause instanceof Error ? cause.message : 'No se pudo reemitir la constancia.';
  } finally {
    actionLoading.value = false;
  }
}

async function downloadCertificate() {
  if (!certificateForDownload.value) return;
  certificateDownloadError.value = '';
  try {
    await generateCourseCertificate(certificateForDownload.value);
  } catch (cause) {
    certificateDownloadError.value = cause instanceof Error
      ? cause.message
      : 'No se pudo descargar el PDF de la constancia.';
  }
}

function formatDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('es-MX');
}

function statusLabel(status: EvaluationRow['status']) {
  return status === 'completed' ? 'Finalizada' : status === 'voided' ? 'Invalidada' : 'En curso';
}

function actionLabel(action: string) {
  const labels: Record<string, string> = {
    admin_created: 'Administrador creado',
    user_updated: 'Cuenta actualizada',
    attempts_reset: 'Intentos restablecidos',
    certificate_reissued: 'Constancia reemitida',
    certificate_revoked: 'Constancia revocada',
  };
  return labels[action] ?? action;
}

async function selectTab(nextTab: AdminTab) {
  tab.value = nextTab;
  if (nextTab === 'stats' && !stats.value) await loadStats();
  if (nextTab === 'accounts' && !users.value.length) await loadUsers();
  if (nextTab === 'answers' && !evaluations.value.length) await loadEvaluations();
  if (nextTab === 'audit' && !auditEntries.value.length) await loadAudit();
}

onMounted(async () => {
  await Promise.all([loadStats(), loadUsers()]);
});
</script>

<template>
  <div class="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)]">
    <InstitutionalHeader :show-logout="true" @logout="logout" />
    <main id="main-content" tabindex="-1" class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-sm font-semibold text-[var(--color-accent)]">Administración FEDE</p>
          <h1 class="mt-2 text-3xl font-bold tracking-tight text-[var(--color-brand-950)]">Panel de administración</h1>
          <p class="mt-2 text-sm text-[var(--color-muted)]">Sesión administrativa: {{ fullName }}</p>
        </div>
        <span class="inline-flex items-center gap-2 rounded-full border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold">
          <Shield :size="17" aria-hidden="true" /> Administrador
        </span>
      </header>

      <nav class="mt-7 flex flex-wrap gap-2 border-b border-[var(--color-line)] pb-3" aria-label="Secciones administrativas">
        <button v-for="item in [
          { id: 'stats', label: 'Estadísticas', icon: BarChart3 },
          { id: 'accounts', label: 'Cuentas', icon: Users },
          { id: 'answers', label: 'Respuestas', icon: BookOpenCheck },
          { id: 'audit', label: 'Auditoría', icon: Activity },
        ]" :key="item.id" type="button" class="inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition"
          :class="tab === item.id ? 'bg-[var(--color-brand-900)] text-white' : 'text-[var(--color-muted)] hover:bg-[var(--color-brand-100)]'"
          :aria-current="tab === item.id ? 'page' : undefined" @click="selectTab(item.id as AdminTab)">
          <component :is="item.icon" :size="17" aria-hidden="true" /> {{ item.label }}
        </button>
      </nav>

      <BaseAlert v-if="error" class="mt-5" variant="destructive" title="No se pudo cargar la información" :description="error">
        <template #action>
          <button type="button" class="min-h-10 rounded-lg border border-[var(--color-line)] bg-white px-3 text-sm font-semibold" @click="tab === 'stats' ? loadStats() : tab === 'accounts' ? loadUsers() : tab === 'answers' ? loadEvaluations() : loadAudit()">Reintentar</button>
        </template>
      </BaseAlert>

      <section v-if="tab === 'stats'" class="mt-6" aria-labelledby="stats-heading" :aria-busy="loadingStats">
        <h2 id="stats-heading" class="sr-only">Resumen estadístico del sistema</h2>
        <div v-if="loadingStats && !stats" class="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6" role="status">Cargando estadísticas…</div>
        <template v-else-if="stats">
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <article v-for="kpi in [
              { label: 'Cuentas registradas', value: stats.kpis.users },
              { label: 'Cuentas activas', value: stats.kpis.active_users },
              { label: 'Administradores activos', value: stats.kpis.active_admins },
              { label: 'Evaluaciones iniciadas', value: stats.kpis.evaluations },
              { label: 'Evaluaciones finalizadas', value: stats.kpis.completed_evaluations },
              { label: 'Constancias vigentes', value: stats.kpis.certificates },
            ]" :key="kpi.label" class="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-card)]">
              <p class="text-sm font-medium text-[var(--color-muted)]">{{ kpi.label }}</p>
              <p class="mt-2 text-3xl font-bold tabular-nums text-[var(--color-brand-950)]">{{ kpi.value }}</p>
            </article>
          </div>

          <div class="mt-5 grid gap-5 lg:grid-cols-2">
            <article class="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
              <h3 class="font-bold">Actividad por módulo</h3>
              <p class="mt-1 text-sm leading-6 text-[var(--color-muted)]">{{ stats.interpretation.modules }}</p>
              <div class="mt-5 space-y-4">
                <div v-for="item in stats.modules" :key="item.module_id">
                  <div class="flex justify-between gap-3 text-sm">
                    <span class="font-semibold">{{ item.name }}</span>
                    <span class="shrink-0 tabular-nums">{{ item.completed }} / {{ item.started }} · promedio {{ item.average_score }}%</span>
                  </div>
                  <div class="mt-2 h-3 overflow-hidden rounded-full bg-[var(--color-brand-100)]" role="img" :aria-label="`${item.completed} de ${item.started} evaluaciones concluidas en ${item.name}`">
                    <div class="h-full rounded-full bg-[var(--color-brand-700)]" :style="{ width: `${item.started ? item.completed / item.started * 100 : 0}%` }" />
                  </div>
                </div>
              </div>
            </article>

            <article class="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
              <h3 class="font-bold">Resultados de evaluaciones</h3>
              <p class="mt-1 text-sm leading-6 text-[var(--color-muted)]">La proporción compara evaluaciones aprobadas con evaluaciones finalizadas no aprobadas; las evaluaciones en curso e invalidadas no se incluyen.</p>
              <div class="mt-5 flex flex-wrap items-center gap-6">
                <div class="h-36 w-36 shrink-0 rounded-full" :style="outcomeStyle" role="img" :aria-label="`${passTotal} aprobadas y ${failTotal} no aprobadas`">
                  <div class="m-4 grid h-28 w-28 place-items-center rounded-full bg-[var(--color-surface)] text-center">
                    <span><strong class="block text-2xl">{{ outcomeTotal ? Math.round(passPercent) : 0 }}%</strong><small class="text-[var(--color-muted)]">aprobación</small></span>
                  </div>
                </div>
                <dl class="space-y-3 text-sm">
                  <div><dt class="font-semibold">Aprobadas</dt><dd class="text-[var(--color-muted)]">{{ passTotal }}</dd></div>
                  <div><dt class="font-semibold">No aprobadas</dt><dd class="text-[var(--color-muted)]">{{ failTotal }}</dd></div>
                  <div><dt class="font-semibold">Finalizadas</dt><dd class="text-[var(--color-muted)]">{{ outcomeTotal }}</dd></div>
                </dl>
              </div>
            </article>

            <article class="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
              <h3 class="font-bold">Evaluaciones finalizadas por día</h3>
              <p class="mt-1 text-sm leading-6 text-[var(--color-muted)]">{{ stats.interpretation.trend }}</p>
              <svg class="mt-4 h-52 w-full overflow-visible" viewBox="0 0 800 200" role="img" aria-label="Gráfica de línea de evaluaciones finalizadas por día">
                <path d="M12 188 H788 M12 104 H788 M12 20 H788" fill="none" stroke="currentColor" class="text-[var(--color-line)]" stroke-width="1" />
                <polyline :points="trendPoints" fill="none" stroke="var(--color-brand-900)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              <div class="flex justify-between text-xs text-[var(--color-muted)]">
                <span>{{ stats.completion_trend[0]?.date }}</span>
                <span>Últimos 30 días</span>
                <span>{{ stats.completion_trend.at(-1)?.date }}</span>
              </div>
            </article>

            <article class="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
              <h3 class="font-bold">Participantes por sector</h3>
              <p class="mt-1 text-sm leading-6 text-[var(--color-muted)]">{{ stats.interpretation.sectors }}</p>
              <div v-if="stats.sector_distribution.length" class="mt-5 space-y-3">
                <div v-for="item in stats.sector_distribution" :key="item.name">
                  <div class="flex justify-between gap-3 text-sm"><span>{{ item.name }}</span><strong class="tabular-nums">{{ item.users }}</strong></div>
                  <div class="mt-1 h-2.5 overflow-hidden rounded-full bg-[var(--color-brand-100)]">
                    <div class="h-full rounded-full bg-[var(--color-brand-700)]" :style="{ width: `${item.users / maxSectorUsers * 100}%` }" />
                  </div>
                </div>
              </div>
              <p v-else class="mt-4 text-sm text-[var(--color-muted)]">Todavía no hay datos de sectores.</p>
            </article>
          </div>
        </template>
      </section>

      <section v-else-if="tab === 'accounts'" class="mt-6 space-y-5">
        <details class="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
          <summary class="cursor-pointer font-bold">Crear administrador</summary>
          <p class="mt-2 text-sm leading-6 text-[var(--color-muted)]">El rol se asigna en el servidor. La contraseña debe tener al menos 12 caracteres.</p>
          <form class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" @submit.prevent="createAdmin">
            <label class="text-sm font-semibold">Nombre<input v-model.trim="createForm.first_name" required maxlength="100" class="admin-field mt-1" /></label>
            <label class="text-sm font-semibold">Apellido paterno<input v-model.trim="createForm.paternal_surname" required maxlength="100" class="admin-field mt-1" /></label>
            <label class="text-sm font-semibold">Apellido materno<input v-model.trim="createForm.maternal_surname" required maxlength="100" class="admin-field mt-1" /></label>
            <label class="text-sm font-semibold">Correo<input v-model.trim="createForm.email" required type="email" class="admin-field mt-1" /></label>
            <label class="text-sm font-semibold">CURP<input v-model.trim="createForm.curp" required minlength="18" maxlength="18" class="admin-field mt-1 uppercase" /></label>
            <label class="text-sm font-semibold">Contraseña inicial<input v-model="createForm.password" required minlength="12" type="password" autocomplete="new-password" class="admin-field mt-1" /></label>
            <div class="sm:col-span-2 lg:col-span-3">
              <button type="submit" class="admin-primary min-h-11 rounded-lg px-4 text-sm font-semibold disabled:opacity-50" :disabled="actionLoading">{{ actionLoading ? 'Creando…' : 'Crear cuenta administradora' }}</button>
            </div>
          </form>
          <p v-if="createError" role="alert" class="mt-3 text-sm font-semibold text-[var(--color-danger)]">{{ createError }}</p>
          <p v-if="createMessage" role="status" class="mt-3 text-sm font-semibold text-[var(--color-success)]">{{ createMessage }}</p>
        </details>

        <div class="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
          <h2 class="text-lg font-bold">Cuentas de usuario y administradores</h2>
          <form class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" @submit.prevent="accountPage = 1; loadUsers()">
            <label class="text-sm font-semibold">Buscar<input v-model="accountQuery" type="search" placeholder="Nombre o correo" class="admin-field mt-1" /></label>
            <label class="text-sm font-semibold">Rol<select v-model="roleFilter" class="admin-field mt-1"><option value="all">Todos</option><option value="admin">Administradores</option><option value="user">Usuarios</option></select></label>
            <label class="text-sm font-semibold">Estado<select v-model="activeFilter" class="admin-field mt-1"><option value="all">Todos</option><option value="active">Activos</option><option value="inactive">Desactivados</option></select></label>
            <button type="submit" class="admin-secondary mt-auto min-h-11 rounded-lg px-4 text-sm font-semibold" :disabled="loadingUsers">Filtrar</button>
          </form>

          <p v-if="loadingUsers" role="status" class="mt-4 text-sm text-[var(--color-muted)]">Cargando cuentas…</p>
          <div v-else-if="!users.length" class="mt-4 rounded-lg bg-[var(--color-brand-100)] p-4 text-sm text-[var(--color-muted)]">No hay cuentas que coincidan con los filtros.</div>
          <div v-else class="mt-4 overflow-x-auto">
            <table class="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead><tr class="border-b border-[var(--color-line)] text-[var(--color-muted)]"><th class="p-3">Cuenta</th><th class="p-3">Rol</th><th class="p-3">Estado</th><th class="p-3">Sector / municipio</th><th class="p-3">Acciones</th></tr></thead>
              <tbody>
                <tr v-for="user in users" :key="user.id" class="border-b border-[var(--color-line)] last:border-0">
                  <td class="p-3"><strong class="block">{{ user.full_name }}</strong><span>{{ user.email }}</span></td>
                  <td class="p-3">{{ user.role === 'admin' ? 'Administrador' : 'Usuario' }}</td>
                  <td class="p-3">{{ user.is_active ? 'Activo' : 'Desactivado' }}</td>
                  <td class="p-3">{{ user.sector || '—' }}<span v-if="user.municipality"> · {{ user.municipality }}</span></td>
                  <td class="p-3"><button type="button" class="admin-secondary min-h-10 rounded-lg px-3 text-xs font-semibold" @click="openUser(user)">Administrar</button></td>
                </tr>
              </tbody>
            </table>
            <div class="mt-4 flex items-center justify-between gap-3 text-sm">
              <span>{{ totalUsers }} cuentas · página {{ accountPage }}</span>
              <div class="flex gap-2">
                <button type="button" class="admin-secondary min-h-10 rounded-lg px-3" :disabled="accountPage <= 1 || loadingUsers" @click="accountPage--; loadUsers()">Anterior</button>
                <button type="button" class="admin-secondary min-h-10 rounded-lg px-3" :disabled="accountPage * 20 >= totalUsers || loadingUsers" @click="accountPage++; loadUsers()">Siguiente</button>
              </div>
            </div>
          </div>
        </div>

        <section v-if="selectedUser" class="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5" aria-labelledby="account-edit-title">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div><h2 id="account-edit-title" class="text-lg font-bold">Administrar {{ selectedUser.full_name }}</h2><p class="text-sm text-[var(--color-muted)]">{{ selectedUser.email }}</p></div>
            <button type="button" class="admin-secondary min-h-10 rounded-lg px-3 text-sm" @click="selectedUser = null">Cerrar</button>
          </div>
          <form class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" @submit.prevent="saveUser">
            <label class="text-sm font-semibold">Nombre<input v-model.trim="userDraft.first_name" required class="admin-field mt-1" /></label>
            <label class="text-sm font-semibold">Apellido paterno<input v-model.trim="userDraft.paternal_surname" required class="admin-field mt-1" /></label>
            <label class="text-sm font-semibold">Apellido materno<input v-model.trim="userDraft.maternal_surname" required class="admin-field mt-1" /></label>
            <label class="text-sm font-semibold">Correo<input v-model.trim="userDraft.email" required type="email" class="admin-field mt-1" /></label>
            <label class="text-sm font-semibold">Rol<select v-model="userDraft.role" class="admin-field mt-1"><option value="user">Usuario</option><option value="admin">Administrador</option></select></label>
            <label class="text-sm font-semibold">Cuenta<select v-model="userDraft.is_active" class="admin-field mt-1"><option :value="true">Activa</option><option :value="false">Desactivada</option></select></label>
            <label class="text-sm font-semibold sm:col-span-2 lg:col-span-3">Motivo del cambio de permisos o estado<input v-model.trim="updateReason" required minlength="5" class="admin-field mt-1" placeholder="Describe el motivo para el registro de auditoría" /></label>
            <div class="sm:col-span-2 lg:col-span-3 flex flex-wrap gap-3">
              <button type="submit" class="admin-primary min-h-11 rounded-lg px-4 text-sm font-semibold" :disabled="actionLoading">Guardar cambios y confirmar</button>
              <span v-if="actionMessage" role="status" class="self-center text-sm font-semibold">{{ actionMessage }}</span>
            </div>
          </form>

          <div class="mt-6 grid gap-5 border-t border-[var(--color-line)] pt-5 lg:grid-cols-2">
            <form class="space-y-3" @submit.prevent="resetAttempts">
              <h3 class="font-bold">Restablecer intentos de examen</h3>
              <p class="text-sm leading-6 text-[var(--color-muted)]">Los intentos se conservarán para auditoría, pero se invalidarán y dejarán de contar. Si existía una constancia de curso, se revocará.</p>
              <label class="block text-sm font-semibold">Módulo<select v-model.number="resetModule" class="admin-field mt-1"><option :value="1">Módulo 1</option><option :value="2">Módulo 2</option><option :value="3">Módulo 3</option></select></label>
              <label class="block text-sm font-semibold">Motivo<input v-model.trim="actionReason" required minlength="5" class="admin-field mt-1" /></label>
              <button type="submit" class="admin-secondary min-h-11 rounded-lg px-4 text-sm font-semibold" :disabled="actionLoading">Confirmar restablecimiento</button>
              <p v-if="resetMessage" role="status" class="text-sm font-semibold">{{ resetMessage }}</p>
            </form>
            <form class="space-y-3" @submit.prevent="reissueCertificate">
              <h3 class="font-bold">Reemitir constancia del curso</h3>
              <p class="text-sm leading-6 text-[var(--color-muted)]">El usuario debe haber acreditado los tres módulos. El folio anterior dejará de ser válido y se generará uno nuevo con la plantilla institucional vigente.</p>
              <label class="block text-sm font-semibold">Motivo<input v-model.trim="actionReason" required minlength="5" class="admin-field mt-1" /></label>
              <button type="submit" class="admin-secondary inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold" :disabled="actionLoading"><FileText :size="16" /> Confirmar reemisión</button>
              <button v-if="certificateForDownload" type="button" class="admin-secondary ml-2 min-h-11 rounded-lg px-4 text-sm font-semibold" :disabled="actionLoading" @click="downloadCertificate">Descargar constancia vigente</button>
              <p v-if="certificateMessage" role="status" class="text-sm font-semibold">{{ certificateMessage }}</p>
              <p v-if="certificateDownloadError" role="alert" class="text-sm font-semibold">{{ certificateDownloadError }} El folio ya fue reemitido; puedes volver a intentar la descarga.</p>
            </form>
          </div>
        </section>
      </section>

      <section v-else-if="tab === 'answers'" class="mt-6 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
        <h2 class="text-lg font-bold">Respuestas por usuario</h2>
        <p class="mt-1 text-sm leading-6 text-[var(--color-muted)]">Consulta respuestas seleccionadas, corrección, módulo, fecha de inicio y estado de cada evaluación.</p>
        <form class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" @submit.prevent="loadEvaluations(1)">
          <label class="text-sm font-semibold">Usuario<input v-model="answerQuery" type="search" placeholder="Nombre o correo" class="admin-field mt-1" /></label>
          <label class="text-sm font-semibold">Examen<select v-model="moduleFilter" class="admin-field mt-1"><option value="">Todos</option><option value="1">Módulo 1</option><option value="2">Módulo 2</option><option value="3">Módulo 3</option></select></label>
          <label class="text-sm font-semibold">Estado<select v-model="statusFilter" class="admin-field mt-1"><option value="all">Todos</option><option value="completed">Finalizada</option><option value="in_progress">En curso</option><option value="voided">Invalidada</option></select></label>
          <label class="text-sm font-semibold">Desde<input v-model="dateFrom" type="date" class="admin-field mt-1" /></label>
          <label class="text-sm font-semibold">Hasta<input v-model="dateTo" type="date" class="admin-field mt-1" /></label>
          <button type="submit" class="admin-primary min-h-11 rounded-lg px-4 text-sm font-semibold sm:col-span-2 lg:col-span-5" :disabled="loadingEvaluations">Aplicar filtros</button>
        </form>

        <p v-if="loadingEvaluations" role="status" class="mt-5 text-sm text-[var(--color-muted)]">Cargando evaluaciones…</p>
        <p v-else-if="!evaluations.length" class="mt-5 rounded-lg bg-[var(--color-brand-100)] p-4 text-sm text-[var(--color-muted)]">No hay evaluaciones para los filtros seleccionados.</p>
        <div v-else class="mt-5 space-y-3">
          <article v-for="evaluation in evaluations" :key="evaluation.id" class="rounded-lg border border-[var(--color-line)]">
            <button type="button" class="flex min-h-16 w-full flex-wrap items-center justify-between gap-3 p-4 text-left" :aria-expanded="expandedEvaluationId === evaluation.id" @click="expandedEvaluationId = expandedEvaluationId === evaluation.id ? null : evaluation.id">
              <span><strong class="block">{{ evaluation.user_name }}</strong><small>{{ evaluation.email }} · {{ evaluation.module_name }} · Intento {{ evaluation.attempt_number }}</small></span>
              <span class="text-right text-sm"><strong class="block">{{ statusLabel(evaluation.status) }} · {{ evaluation.score === null ? '—' : `${evaluation.score}%` }}</strong><small>{{ formatDate(evaluation.started_at) }}</small></span>
            </button>
            <div v-if="expandedEvaluationId === evaluation.id" class="border-t border-[var(--color-line)] p-4">
              <p v-if="!evaluation.answers.length" class="text-sm text-[var(--color-muted)]">Esta evaluación aún no tiene respuestas guardadas.</p>
              <ol v-else class="space-y-4">
                <li v-for="answer in evaluation.answers" :key="answer.question_number" class="rounded-lg bg-[var(--color-brand-100)] p-4">
                  <p class="font-semibold">{{ answer.question_number }}. {{ answer.question }}</p>
                  <p class="mt-2 text-sm">Respuesta: <strong>{{ answer.selected_letter }}. {{ answer.selected_text }}</strong></p>
                  <p class="mt-1 text-xs font-semibold">{{ answer.is_correct ? 'Correcta' : 'Incorrecta' }}</p>
                </li>
              </ol>
            </div>
          </article>
          <div class="flex items-center justify-between gap-3 text-sm">
            <span>{{ totalEvaluations }} evaluaciones · página {{ page }}</span>
            <div class="flex gap-2">
              <button type="button" class="admin-secondary min-h-10 rounded-lg px-3" :disabled="page <= 1 || loadingEvaluations" @click="loadEvaluations(page - 1)">Anterior</button>
              <button type="button" class="admin-secondary min-h-10 rounded-lg px-3" :disabled="page * 20 >= totalEvaluations || loadingEvaluations" @click="loadEvaluations(page + 1)">Siguiente</button>
            </div>
          </div>
        </div>
      </section>

      <section v-else class="mt-6 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
        <h2 class="text-lg font-bold">Auditoría administrativa</h2>
        <p class="mt-1 text-sm leading-6 text-[var(--color-muted)]">Registro de quién realizó cambios de rol, desactivaciones, reemisiones y restablecimientos, con fecha, motivo y entidad afectada.</p>
        <p v-if="loadingAudit" role="status" class="mt-5 text-sm text-[var(--color-muted)]">Cargando auditoría…</p>
        <p v-else-if="!auditEntries.length" class="mt-5 rounded-lg bg-[var(--color-brand-100)] p-4 text-sm text-[var(--color-muted)]">No hay acciones administrativas registradas.</p>
        <ol v-else class="mt-5 divide-y divide-[var(--color-line)]">
          <li v-for="entry in auditEntries" :key="entry.id" class="py-4 first:pt-0">
            <div class="flex flex-wrap justify-between gap-2">
              <strong>{{ actionLabel(entry.action) }}</strong>
              <time class="text-sm text-[var(--color-muted)]">{{ formatDate(entry.created_at) }}</time>
            </div>
            <p class="mt-1 text-sm text-[var(--color-muted)]">Administrador #{{ entry.actor_user_id }} · Usuario afectado #{{ entry.target_user_id ?? 'eliminado' }}<span v-if="entry.module_id"> · Módulo {{ entry.module_id }}</span></p>
            <p v-if="entry.details.reason" class="mt-1 text-sm">Motivo: {{ entry.details.reason }}</p>
            <p v-if="entry.details.attempts_invalidated" class="mt-1 text-sm">Intentos invalidados: {{ entry.details.attempts_invalidated }}</p>
            <p v-if="entry.details.folio" class="mt-1 text-sm">Folio emitido: {{ entry.details.folio }}</p>
          </li>
        </ol>
      </section>
    </main>
  </div>
</template>

<style scoped>
.admin-field {
  display: block;
  width: 100%;
  min-height: 2.75rem;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  padding: 0.55rem 0.75rem;
  color: var(--color-ink);
  font-weight: 400;
}
.admin-field:focus-visible {
  outline: 2px solid var(--color-brand-700);
  outline-offset: 2px;
}
.admin-primary {
  background: var(--color-brand-900);
  color: white;
}
.admin-primary:hover:not(:disabled) {
  background: var(--color-brand-800);
}
.admin-secondary {
  border: 1px solid var(--color-line);
  background: var(--color-surface);
  color: var(--color-brand-900);
}
.admin-secondary:hover:not(:disabled) {
  background: var(--color-brand-100);
}
</style>
