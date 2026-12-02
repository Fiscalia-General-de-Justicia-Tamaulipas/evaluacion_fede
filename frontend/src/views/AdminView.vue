<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { Activity, BarChart3, BookOpenCheck, FileText, LoaderCircle, Shield, Users } from '@lucide/vue';
import {
  api,
  type AdminAuditEntry,
  type AdminEvaluation,
  type AdminStats,
  type AdminUser,
  type CertificateData,
} from '../lib/api';
import { useAuth } from '../lib/auth';
import { generateCourseCertificate } from '../lib/certificate';
import { catalog } from '../data/catalog';
import FieldError from '../components/auth/FieldError.vue';

type AdminTab = 'stats' | 'accounts' | 'answers' | 'audit';

const auth = useAuth();
const moduleOptions = catalog[0].modules.map((m) => ({ id: m.apiId, label: `Módulo ${m.number}` }));

const tabs = [
  { id: 'stats', label: 'Estadísticas', icon: BarChart3 },
  { id: 'accounts', label: 'Cuentas', icon: Users },
  { id: 'answers', label: 'Respuestas', icon: BookOpenCheck },
  { id: 'audit', label: 'Auditoría', icon: Activity },
] as const;

const tab = ref<AdminTab>('stats');
const stats = ref<AdminStats | null>(null);
const users = ref<AdminUser[]>([]);
const evaluations = ref<AdminEvaluation[]>([]);
const auditEntries = ref<AdminAuditEntry[]>([]);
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
const certificateForDownload = ref<CertificateData | null>(null);
const certificateDownloadError = ref('');
const error = ref('');
const actionMessage = ref('');
const resetMessage = ref('');
const certificateMessage = ref('');
const createError = ref('');
const createMessage = ref('');
const resetReason = ref('');
const reissueReason = ref('');
const updateReason = ref('');

const emptyCreateForm = () => ({ first_name: '', paternal_surname: '', maternal_surname: '', email: '', curp: '', password: '' });
const createForm = ref(emptyCreateForm());
const userDraft = ref({
  first_name: '',
  paternal_surname: '',
  maternal_surname: '',
  email: '',
  role: 'user' as 'admin' | 'user',
  is_active: true,
});
const resetModule = ref(moduleOptions[0]?.id ?? 1);

const passTotal = computed(() => stats.value?.outcomes.passed ?? 0);
const failTotal = computed(() => stats.value?.outcomes.not_passed ?? 0);
const outcomeTotal = computed(() => passTotal.value + failTotal.value);
const passPercent = computed(() => (outcomeTotal.value ? (passTotal.value / outcomeTotal.value) * 100 : 0));
const outcomeStyle = computed(() => ({
  background: `conic-gradient(var(--color-ink-900) ${passPercent.value}%, var(--color-ink-100) 0)`,
}));
const trendPoints = computed(() => {
  const values = stats.value?.completion_trend ?? [];
  if (!values.length) return '';
  const max = Math.max(...values.map((item) => item.completed), 1);
  return values
    .map((item, index) => {
      const x = values.length === 1 ? 400 : 12 + index * (776 / (values.length - 1));
      const y = 188 - (item.completed / max) * 168;
      return `${x},${y}`;
    })
    .join(' ');
});
const maxSectorUsers = computed(() => Math.max(...(stats.value?.sector_distribution.map((item) => item.users) ?? [1]), 1));
const kpis = computed(() =>
  stats.value
    ? [
        { label: 'Cuentas registradas', value: stats.value.kpis.users },
        { label: 'Cuentas activas', value: stats.value.kpis.active_users },
        { label: 'Administradores activos', value: stats.value.kpis.active_admins },
        { label: 'Evaluaciones iniciadas', value: stats.value.kpis.evaluations },
        { label: 'Evaluaciones finalizadas', value: stats.value.kpis.completed_evaluations },
        { label: 'Constancias vigentes', value: stats.value.kpis.certificates },
      ]
    : [],
);

const message = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

async function loadStats() {
  loadingStats.value = true;
  error.value = '';
  try {
    stats.value = await api.admin.stats();
  } catch (e) {
    error.value = message(e, 'No se pudieron cargar las estadísticas.');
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
    const data = await api.admin.users(params);
    users.value = data.users;
    totalUsers.value = data.total;
  } catch (e) {
    error.value = message(e, 'No se pudieron consultar las cuentas.');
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
    const data = await api.admin.evaluations(params);
    evaluations.value = data.evaluations;
    totalEvaluations.value = data.total;
  } catch (e) {
    error.value = message(e, 'No se pudieron consultar las evaluaciones.');
  } finally {
    loadingEvaluations.value = false;
  }
}

async function loadAudit() {
  loadingAudit.value = true;
  error.value = '';
  try {
    auditEntries.value = (await api.admin.auditLogs(new URLSearchParams({ page: '1', page_size: '50' }))).logs;
  } catch (e) {
    error.value = message(e, 'No se pudo consultar la auditoría.');
  } finally {
    loadingAudit.value = false;
  }
}

function retry() {
  if (tab.value === 'stats') return loadStats();
  if (tab.value === 'accounts') return loadUsers();
  if (tab.value === 'answers') return loadEvaluations(page.value);
  return loadAudit();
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
  resetReason.value = '';
  reissueReason.value = '';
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
    await api.admin.createAdmin({ ...createForm.value, curp: createForm.value.curp.toUpperCase() });
    createForm.value = emptyCreateForm();
    createMessage.value = 'La cuenta administradora se creó correctamente.';
    await Promise.all([loadUsers(), loadStats(), loadAudit()]);
  } catch (e) {
    createError.value = message(e, 'No se pudo crear el administrador.');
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
    await api.admin.updateUser(selectedUser.value.id, { ...userDraft.value, confirm: true, reason: updateReason.value });
    actionMessage.value = 'Los datos de la cuenta se actualizaron.';
    await Promise.all([loadUsers(), loadStats(), loadAudit()]);
    const updated = users.value.find((item) => item.id === selectedUser.value?.id);
    if (updated) {
      openUser(updated);
      actionMessage.value = 'Los datos de la cuenta se actualizaron.';
    }
  } catch (e) {
    actionMessage.value = message(e, 'No se pudo actualizar la cuenta.');
  } finally {
    actionLoading.value = false;
  }
}

async function resetAttempts() {
  if (!selectedUser.value) return;
  actionLoading.value = true;
  resetMessage.value = '';
  try {
    const result = await api.admin.resetAttempts(selectedUser.value.id, resetModule.value, resetReason.value);
    resetMessage.value = `Se invalidaron ${result.invalidated_attempts} intentos.${result.certificate_revoked ? ' La constancia del curso también quedó revocada.' : ''}`;
    resetReason.value = '';
    await Promise.all([loadStats(), loadAudit(), loadEvaluations()]);
  } catch (e) {
    resetMessage.value = message(e, 'No se pudieron restablecer los intentos.');
  } finally {
    actionLoading.value = false;
  }
}

async function reissueCertificate() {
  if (!selectedUser.value) return;
  actionLoading.value = true;
  certificateMessage.value = '';
  try {
    const certificate = await api.admin.reissueCertificate(selectedUser.value.id, reissueReason.value);
    certificateForDownload.value = certificate;
    certificateMessage.value = `Constancia reemitida. Folio vigente: ${certificate.folio}.`;
    reissueReason.value = '';
    await downloadCertificate();
    await Promise.all([loadStats(), loadAudit()]);
  } catch (e) {
    certificateMessage.value = message(e, 'No se pudo reemitir la constancia.');
  } finally {
    actionLoading.value = false;
  }
}

async function downloadCertificate() {
  if (!certificateForDownload.value) return;
  certificateDownloadError.value = '';
  try {
    await generateCourseCertificate(certificateForDownload.value);
  } catch (e) {
    certificateDownloadError.value = message(e, 'No se pudo descargar el PDF de la constancia.');
  }
}

function formatDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('es-MX');
}

function statusLabel(status: AdminEvaluation['status']) {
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
  error.value = '';
  if (nextTab === 'stats' && !stats.value) await loadStats();
  if (nextTab === 'accounts' && !users.value.length) await loadUsers();
  if (nextTab === 'answers' && !evaluations.value.length) await loadEvaluations();
  if (nextTab === 'audit' && !auditEntries.value.length) await loadAudit();
}

onMounted(async () => {
  await Promise.all([loadStats(), loadUsers()]);
});

const field =
  'mt-2 block h-11 w-full rounded-[3px] border border-ink-300 bg-white px-3 text-sm font-normal text-ink-950 transition outline-none placeholder:text-ink-400 focus:border-ink-900 focus:ring-2 focus:ring-ink-200';
const label = 'kicker !text-ink-700';
const tabClass =
  'relative inline-flex min-h-12 items-center gap-2 px-1 text-[13px] font-semibold tracking-[0.08em] uppercase transition';
const tabActive = 'text-ink-950 after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-ink-900';
</script>

<template>
  <div class="bg-paper">
    <section class="relative isolate overflow-hidden bg-ink-900 text-white">
      <div class="bg-facets absolute inset-0 -z-10 opacity-60" />
      <div class="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-6 px-4 py-10 sm:px-6 md:py-14">
        <div>
          <p class="kicker !text-white/70">Administración FEDE</p>
          <h1 class="mt-3 font-serif text-3xl leading-tight font-semibold !text-white sm:text-4xl">Panel de administración</h1>
          <p class="mt-3 text-white/85">Sesión administrativa: {{ auth.fullName.value }}</p>
        </div>
        <span class="tag border-white/60 text-white"><Shield :size="13" /> Administrador</span>
      </div>
    </section>

    <div class="sticky top-16 z-30 border-b border-ink-200 bg-white md:top-[76px]">
      <nav class="mx-auto flex max-w-7xl gap-6 overflow-x-auto px-4 sm:gap-8 sm:px-6" aria-label="Secciones administrativas">
        <button
          v-for="item in tabs"
          :key="item.id"
          type="button"
          :class="[tabClass, tab === item.id ? tabActive : 'text-ink-500 hover:text-ink-950']"
          :aria-current="tab === item.id ? 'page' : undefined"
          @click="selectTab(item.id)"
        >
          <component :is="item.icon" :size="16" aria-hidden="true" /> {{ item.label }}
        </button>
      </nav>
    </div>

    <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-10">
      <div v-if="error" class="mb-6 flex flex-wrap items-center gap-3">
        <FieldError class="flex-1">{{ error }}</FieldError>
        <button type="button" class="btn-outline !min-h-10" @click="retry">Reintentar</button>
      </div>

      <!-- Estadísticas -->
      <section v-if="tab === 'stats'" aria-labelledby="stats-heading" :aria-busy="loadingStats">
        <h2 id="stats-heading" class="sr-only">Resumen estadístico del sistema</h2>
        <p v-if="loadingStats && !stats" class="card flex items-center gap-2 p-6 text-ink-600" role="status">
          <LoaderCircle :size="16" class="animate-spin" /> Cargando estadísticas…
        </p>
        <template v-else-if="stats">
          <div class="grid gap-px overflow-hidden rounded-[4px] border border-ink-200 bg-ink-200 sm:grid-cols-2 lg:grid-cols-3">
            <article v-for="kpi in kpis" :key="kpi.label" class="bg-white p-6">
              <p class="kicker">{{ kpi.label }}</p>
              <p class="mt-3 font-serif text-4xl font-semibold text-ink-950 tabular-nums">{{ kpi.value }}</p>
            </article>
          </div>

          <div class="mt-6 grid gap-6 lg:grid-cols-2">
            <article class="card p-6">
              <h3 class="text-xl font-semibold">Actividad por módulo</h3>
              <p class="mt-1 text-sm leading-6 text-ink-600">{{ stats.interpretation.modules }}</p>
              <div class="mt-6 space-y-5">
                <div v-for="item in stats.modules" :key="item.module_id">
                  <div class="flex justify-between gap-3 text-sm">
                    <span class="font-semibold text-ink-900">{{ item.name }}</span>
                    <span class="shrink-0 text-ink-600 tabular-nums">{{ item.completed }} / {{ item.started }} · promedio {{ item.average_score }}%</span>
                  </div>
                  <div class="mt-2 h-2 overflow-hidden bg-ink-100" role="img" :aria-label="`${item.completed} de ${item.started} evaluaciones concluidas en ${item.name}`">
                    <div class="h-full bg-ink-900" :style="{ width: `${item.started ? (item.completed / item.started) * 100 : 0}%` }" />
                  </div>
                </div>
              </div>
            </article>

            <article class="card p-6">
              <h3 class="text-xl font-semibold">Resultados de evaluaciones</h3>
              <p class="mt-1 text-sm leading-6 text-ink-600">
                Compara evaluaciones aprobadas con evaluaciones finalizadas no aprobadas; las evaluaciones en curso e invalidadas no se incluyen.
              </p>
              <div class="mt-6 flex flex-wrap items-center gap-8">
                <div class="size-36 shrink-0 rounded-full" :style="outcomeStyle" role="img" :aria-label="`${passTotal} aprobadas y ${failTotal} no aprobadas`">
                  <div class="m-4 grid size-28 place-items-center rounded-full bg-white text-center">
                    <span>
                      <strong class="block font-serif text-2xl text-ink-950">{{ outcomeTotal ? Math.round(passPercent) : 0 }}%</strong>
                      <small class="text-ink-500">aprobación</small>
                    </span>
                  </div>
                </div>
                <dl class="space-y-3 text-sm">
                  <div><dt class="kicker">Aprobadas</dt><dd class="mt-0.5 font-semibold text-ink-950 tabular-nums">{{ passTotal }}</dd></div>
                  <div><dt class="kicker">No aprobadas</dt><dd class="mt-0.5 font-semibold text-ink-950 tabular-nums">{{ failTotal }}</dd></div>
                  <div><dt class="kicker">Finalizadas</dt><dd class="mt-0.5 font-semibold text-ink-950 tabular-nums">{{ outcomeTotal }}</dd></div>
                </dl>
              </div>
            </article>

            <article class="card p-6">
              <h3 class="text-xl font-semibold">Evaluaciones finalizadas por día</h3>
              <p class="mt-1 text-sm leading-6 text-ink-600">{{ stats.interpretation.trend }}</p>
              <svg class="mt-4 h-52 w-full overflow-visible" viewBox="0 0 800 200" role="img" aria-label="Gráfica de línea de evaluaciones finalizadas por día">
                <path d="M12 188 H788 M12 104 H788 M12 20 H788" fill="none" stroke="var(--color-ink-200)" stroke-width="1" />
                <polyline :points="trendPoints" fill="none" stroke="var(--color-ink-900)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              <div class="flex justify-between text-xs text-ink-500">
                <span>{{ stats.completion_trend[0]?.date }}</span>
                <span>Últimos 30 días</span>
                <span>{{ stats.completion_trend.at(-1)?.date }}</span>
              </div>
            </article>

            <article class="card p-6">
              <h3 class="text-xl font-semibold">Participantes por sector</h3>
              <p class="mt-1 text-sm leading-6 text-ink-600">{{ stats.interpretation.sectors }}</p>
              <div v-if="stats.sector_distribution.length" class="mt-6 space-y-4">
                <div v-for="item in stats.sector_distribution" :key="item.name">
                  <div class="flex justify-between gap-3 text-sm">
                    <span class="text-ink-800">{{ item.name }}</span><strong class="text-ink-950 tabular-nums">{{ item.users }}</strong>
                  </div>
                  <div class="mt-1.5 h-2 overflow-hidden bg-ink-100">
                    <div class="h-full bg-ink-900" :style="{ width: `${(item.users / maxSectorUsers) * 100}%` }" />
                  </div>
                </div>
              </div>
              <p v-else class="mt-4 text-sm text-ink-500">Todavía no hay datos de sectores.</p>
            </article>
          </div>
        </template>
      </section>

      <!-- Cuentas -->
      <section v-else-if="tab === 'accounts'" class="space-y-6">
        <details class="card p-6">
          <summary class="cursor-pointer font-serif text-xl font-semibold text-ink-950">Crear administrador</summary>
          <p class="mt-2 text-sm leading-6 text-ink-600">El rol se asigna en el servidor. La contraseña debe tener al menos 12 caracteres.</p>
          <form class="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" @submit.prevent="createAdmin">
            <label class="block"><span :class="label">Nombre</span><input v-model.trim="createForm.first_name" required maxlength="100" :class="field" /></label>
            <label class="block"><span :class="label">Apellido paterno</span><input v-model.trim="createForm.paternal_surname" required maxlength="100" :class="field" /></label>
            <label class="block"><span :class="label">Apellido materno</span><input v-model.trim="createForm.maternal_surname" required maxlength="100" :class="field" /></label>
            <label class="block"><span :class="label">Correo</span><input v-model.trim="createForm.email" required type="email" :class="field" /></label>
            <label class="block"><span :class="label">CURP</span><input v-model.trim="createForm.curp" required minlength="18" maxlength="18" :class="field" class="uppercase" /></label>
            <label class="block"><span :class="label">Contraseña inicial</span><input v-model="createForm.password" required minlength="12" type="password" autocomplete="new-password" :class="field" /></label>
            <div class="sm:col-span-2 lg:col-span-3">
              <button type="submit" class="btn-primary" :disabled="actionLoading">
                <LoaderCircle v-if="actionLoading" :size="16" class="animate-spin" />
                {{ actionLoading ? 'Creando…' : 'Crear cuenta administradora' }}
              </button>
            </div>
          </form>
          <FieldError v-if="createError" class="mt-4">{{ createError }}</FieldError>
          <FieldError v-if="createMessage" kind="success" class="mt-4">{{ createMessage }}</FieldError>
        </details>

        <div class="card p-6">
          <h2 class="text-2xl font-semibold">Cuentas de usuario y administradores</h2>
          <form class="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4" @submit.prevent="accountPage = 1; loadUsers()">
            <label class="block"><span :class="label">Buscar</span><input v-model="accountQuery" type="search" placeholder="Nombre o correo" :class="field" /></label>
            <label class="block">
              <span :class="label">Rol</span>
              <select v-model="roleFilter" :class="field"><option value="all">Todos</option><option value="admin">Administradores</option><option value="user">Usuarios</option></select>
            </label>
            <label class="block">
              <span :class="label">Estado</span>
              <select v-model="activeFilter" :class="field"><option value="all">Todos</option><option value="active">Activos</option><option value="inactive">Desactivados</option></select>
            </label>
            <button type="submit" class="btn-outline mt-auto" :disabled="loadingUsers">Filtrar</button>
          </form>

          <p v-if="loadingUsers" role="status" class="mt-5 flex items-center gap-2 text-sm text-ink-600"><LoaderCircle :size="16" class="animate-spin" /> Cargando cuentas…</p>
          <p v-else-if="!users.length" class="mt-5 bg-ink-50 p-4 text-sm text-ink-600">No hay cuentas que coincidan con los filtros.</p>
          <div v-else class="mt-5 overflow-x-auto">
            <table class="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr class="border-b border-ink-900">
                  <th class="kicker p-3">Cuenta</th>
                  <th class="kicker p-3">Rol</th>
                  <th class="kicker p-3">Estado</th>
                  <th class="kicker p-3">Sector / municipio</th>
                  <th class="kicker p-3">Acciones</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="user in users" :key="user.id" class="border-b border-ink-200 last:border-0">
                  <td class="p-3"><strong class="block text-ink-950">{{ user.full_name }}</strong><span class="text-ink-600">{{ user.email }}</span></td>
                  <td class="p-3">{{ user.role === 'admin' ? 'Administrador' : 'Usuario' }}</td>
                  <td class="p-3">
                    <span class="tag" :class="user.is_active ? 'border-ink-900 text-ink-900' : 'border-dashed border-ink-300 text-ink-500'">{{ user.is_active ? 'Activo' : 'Desactivado' }}</span>
                  </td>
                  <td class="p-3 text-ink-700">{{ user.sector || '—' }}<span v-if="user.municipality"> · {{ user.municipality }}</span></td>
                  <td class="p-3"><button type="button" class="btn-outline !min-h-9 !px-3 !text-xs" @click="openUser(user)">Administrar</button></td>
                </tr>
              </tbody>
            </table>
            <div class="mt-5 flex items-center justify-between gap-3 text-sm text-ink-600">
              <span>{{ totalUsers }} cuentas · página {{ accountPage }}</span>
              <div class="flex gap-2">
                <button type="button" class="btn-outline !min-h-9" :disabled="accountPage <= 1 || loadingUsers" @click="accountPage--; loadUsers()">Anterior</button>
                <button type="button" class="btn-outline !min-h-9" :disabled="accountPage * 20 >= totalUsers || loadingUsers" @click="accountPage++; loadUsers()">Siguiente</button>
              </div>
            </div>
          </div>
        </div>

        <section v-if="selectedUser" class="card p-6" aria-labelledby="account-edit-title">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p class="kicker">Cuenta seleccionada</p>
              <h2 id="account-edit-title" class="mt-2 text-2xl font-semibold">Administrar {{ selectedUser.full_name }}</h2>
              <p class="text-sm text-ink-600">{{ selectedUser.email }}</p>
            </div>
            <button type="button" class="btn-ghost !min-h-9" @click="selectedUser = null">Cerrar</button>
          </div>
          <form class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" @submit.prevent="saveUser">
            <label class="block"><span :class="label">Nombre</span><input v-model.trim="userDraft.first_name" required :class="field" /></label>
            <label class="block"><span :class="label">Apellido paterno</span><input v-model.trim="userDraft.paternal_surname" required :class="field" /></label>
            <label class="block"><span :class="label">Apellido materno</span><input v-model.trim="userDraft.maternal_surname" required :class="field" /></label>
            <label class="block"><span :class="label">Correo</span><input v-model.trim="userDraft.email" required type="email" :class="field" /></label>
            <label class="block">
              <span :class="label">Rol</span>
              <select v-model="userDraft.role" :class="field"><option value="user">Usuario</option><option value="admin">Administrador</option></select>
            </label>
            <label class="block">
              <span :class="label">Cuenta</span>
              <select v-model="userDraft.is_active" :class="field"><option :value="true">Activa</option><option :value="false">Desactivada</option></select>
            </label>
            <label class="block sm:col-span-2 lg:col-span-3">
              <span :class="label">Motivo del cambio de permisos o estado</span>
              <input v-model.trim="updateReason" required minlength="5" :class="field" placeholder="Describa el motivo para el registro de auditoría" />
            </label>
            <div class="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
              <button type="submit" class="btn-primary" :disabled="actionLoading">Guardar cambios y confirmar</button>
              <span v-if="actionMessage" role="status" class="text-sm font-semibold text-ink-800">{{ actionMessage }}</span>
            </div>
          </form>

          <div class="mt-8 grid gap-8 border-t border-ink-200 pt-6 lg:grid-cols-2">
            <form class="space-y-4" @submit.prevent="resetAttempts">
              <h3 class="text-xl font-semibold">Restablecer intentos de examen</h3>
              <p class="text-sm leading-6 text-ink-600">
                Los intentos se conservan para auditoría, pero se invalidan y dejan de contar. Si existía una constancia del curso, se revoca.
              </p>
              <label class="block">
                <span :class="label">Módulo</span>
                <select v-model.number="resetModule" :class="field">
                  <option v-for="m in moduleOptions" :key="m.id" :value="m.id">{{ m.label }}</option>
                </select>
              </label>
              <label class="block"><span :class="label">Motivo</span><input v-model.trim="resetReason" required minlength="5" :class="field" /></label>
              <button type="submit" class="btn-outline" :disabled="actionLoading">Confirmar restablecimiento</button>
              <p v-if="resetMessage" role="status" class="text-sm font-semibold text-ink-800">{{ resetMessage }}</p>
            </form>
            <form class="space-y-4" @submit.prevent="reissueCertificate">
              <h3 class="text-xl font-semibold">Reemitir constancia del curso</h3>
              <p class="text-sm leading-6 text-ink-600">
                El participante debe haber acreditado los tres módulos. El folio anterior deja de ser válido y se genera uno nuevo con la plantilla institucional vigente.
              </p>
              <label class="block"><span :class="label">Motivo</span><input v-model.trim="reissueReason" required minlength="5" :class="field" /></label>
              <div class="flex flex-wrap gap-2">
                <button type="submit" class="btn-outline" :disabled="actionLoading"><FileText :size="16" /> Confirmar reemisión</button>
                <button v-if="certificateForDownload" type="button" class="btn-ghost" :disabled="actionLoading" @click="downloadCertificate">Descargar constancia vigente</button>
              </div>
              <p v-if="certificateMessage" role="status" class="text-sm font-semibold text-ink-800">{{ certificateMessage }}</p>
              <FieldError v-if="certificateDownloadError">{{ certificateDownloadError }} El folio ya fue reemitido; puede volver a intentar la descarga.</FieldError>
            </form>
          </div>
        </section>
      </section>

      <!-- Respuestas -->
      <section v-else-if="tab === 'answers'" class="card p-6">
        <h2 class="text-2xl font-semibold">Respuestas por participante</h2>
        <p class="mt-1 text-sm leading-6 text-ink-600">Respuestas seleccionadas, corrección, módulo, fecha de inicio y estado de cada evaluación.</p>
        <form class="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-5" @submit.prevent="loadEvaluations(1)">
          <label class="block"><span :class="label">Participante</span><input v-model="answerQuery" type="search" placeholder="Nombre o correo" :class="field" /></label>
          <label class="block">
            <span :class="label">Examen</span>
            <select v-model="moduleFilter" :class="field">
              <option value="">Todos</option>
              <option v-for="m in moduleOptions" :key="m.id" :value="String(m.id)">{{ m.label }}</option>
            </select>
          </label>
          <label class="block">
            <span :class="label">Estado</span>
            <select v-model="statusFilter" :class="field">
              <option value="all">Todos</option><option value="completed">Finalizada</option><option value="in_progress">En curso</option><option value="voided">Invalidada</option>
            </select>
          </label>
          <label class="block"><span :class="label">Desde</span><input v-model="dateFrom" type="date" :class="field" /></label>
          <label class="block"><span :class="label">Hasta</span><input v-model="dateTo" type="date" :class="field" /></label>
          <button type="submit" class="btn-primary sm:col-span-2 lg:col-span-5" :disabled="loadingEvaluations">Aplicar filtros</button>
        </form>

        <p v-if="loadingEvaluations" role="status" class="mt-6 flex items-center gap-2 text-sm text-ink-600"><LoaderCircle :size="16" class="animate-spin" /> Cargando evaluaciones…</p>
        <p v-else-if="!evaluations.length" class="mt-6 bg-ink-50 p-4 text-sm text-ink-600">No hay evaluaciones para los filtros seleccionados.</p>
        <div v-else class="mt-6 space-y-3">
          <article v-for="evaluation in evaluations" :key="evaluation.id" class="rounded-[4px] border border-ink-200">
            <button
              type="button"
              class="flex min-h-16 w-full flex-wrap items-center justify-between gap-3 p-4 text-left transition hover:bg-ink-50"
              :aria-expanded="expandedEvaluationId === evaluation.id"
              @click="expandedEvaluationId = expandedEvaluationId === evaluation.id ? null : evaluation.id"
            >
              <span>
                <strong class="block text-ink-950">{{ evaluation.user_name }}</strong>
                <small class="text-ink-600">{{ evaluation.email }} · {{ evaluation.module_name }} · Intento {{ evaluation.attempt_number }}</small>
              </span>
              <span class="text-right text-sm">
                <strong class="block text-ink-950">{{ statusLabel(evaluation.status) }} · {{ evaluation.score === null ? '—' : `${evaluation.score}%` }}</strong>
                <small class="text-ink-500">{{ formatDate(evaluation.started_at) }}</small>
              </span>
            </button>
            <div v-if="expandedEvaluationId === evaluation.id" class="border-t border-ink-200 p-4">
              <p v-if="!evaluation.answers.length" class="text-sm text-ink-500">Esta evaluación aún no tiene respuestas guardadas.</p>
              <ol v-else class="space-y-3">
                <li v-for="answer in evaluation.answers" :key="answer.question_number" class="border-l-2 bg-ink-50 p-4" :class="answer.is_correct ? 'border-ink-900' : 'border-ink-300'">
                  <p class="font-semibold text-ink-950">{{ answer.question_number }}. {{ answer.question }}</p>
                  <p class="mt-2 text-sm text-ink-800">Respuesta: <strong>{{ answer.selected_letter }}. {{ answer.selected_text }}</strong></p>
                  <p class="kicker mt-2">{{ answer.is_correct ? 'Correcta' : 'Incorrecta' }}</p>
                </li>
              </ol>
            </div>
          </article>
          <div class="flex items-center justify-between gap-3 pt-2 text-sm text-ink-600">
            <span>{{ totalEvaluations }} evaluaciones · página {{ page }}</span>
            <div class="flex gap-2">
              <button type="button" class="btn-outline !min-h-9" :disabled="page <= 1 || loadingEvaluations" @click="loadEvaluations(page - 1)">Anterior</button>
              <button type="button" class="btn-outline !min-h-9" :disabled="page * 20 >= totalEvaluations || loadingEvaluations" @click="loadEvaluations(page + 1)">Siguiente</button>
            </div>
          </div>
        </div>
      </section>

      <!-- Auditoría -->
      <section v-else class="card p-6">
        <h2 class="text-2xl font-semibold">Auditoría administrativa</h2>
        <p class="mt-1 text-sm leading-6 text-ink-600">
          Registro de cambios de rol, desactivaciones, reemisiones y restablecimientos, con fecha, motivo y cuenta afectada.
        </p>
        <p v-if="loadingAudit" role="status" class="mt-6 flex items-center gap-2 text-sm text-ink-600"><LoaderCircle :size="16" class="animate-spin" /> Cargando auditoría…</p>
        <p v-else-if="!auditEntries.length" class="mt-6 bg-ink-50 p-4 text-sm text-ink-600">No hay acciones administrativas registradas.</p>
        <ol v-else class="mt-6 divide-y divide-ink-200">
          <li v-for="entry in auditEntries" :key="entry.id" class="py-4 first:pt-0">
            <div class="flex flex-wrap justify-between gap-2">
              <strong class="text-ink-950">{{ actionLabel(entry.action) }}</strong>
              <time class="text-sm text-ink-500">{{ formatDate(entry.created_at) }}</time>
            </div>
            <p class="mt-1 text-sm text-ink-600">
              Administrador #{{ entry.actor_user_id }} · Cuenta afectada #{{ entry.target_user_id ?? 'eliminada' }}<span v-if="entry.module_id"> · Módulo {{ entry.module_id }}</span>
            </p>
            <p v-if="entry.details.reason" class="mt-1 text-sm text-ink-800">Motivo: {{ entry.details.reason }}</p>
            <p v-if="entry.details.attempts_invalidated" class="mt-1 text-sm text-ink-800">Intentos invalidados: {{ entry.details.attempts_invalidated }}</p>
            <p v-if="entry.details.folio" class="mt-1 text-sm text-ink-800">Folio emitido: {{ entry.details.folio }}</p>
          </li>
        </ol>
      </section>
    </div>
  </div>
</template>
