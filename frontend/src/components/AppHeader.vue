<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { ChevronDown, LayoutList, LogOut, Shield } from '@lucide/vue';
import { useAuth } from '../lib/auth';
import { useAdminAccess } from '../lib/adminAccess';
import { api } from '../lib/api';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { singleCourse } from '../data/catalog';

defineProps<{ focus?: boolean }>();

const auth = useAuth();
const router = useRouter();
const route = useRoute();
const { course } = useCurrentCourse();
// Con varios cursos, «Contenido temático» y «Módulos» solo aparecen dentro de un curso.
const showCourseLinks = computed(() => singleCourse || !!route.params.courseId);
const menuOpen = ref(false);
const admin = useAdminAccess();
const isAdmin = computed(() => admin.state.value === 'admin');

function toggleMenu() {
  menuOpen.value = !menuOpen.value;
  if (menuOpen.value) void admin.check();
}

async function signOut() {
  menuOpen.value = false;
  // El cierre local no depende de la red; el backend invalida el token si responde.
  const request = api.auth.logout().catch(() => undefined);
  auth.clearSession();
  await router.push({ name: 'home' });
  await request;
}

const link =
  'relative flex h-full items-center text-[13px] font-semibold tracking-[0.08em] text-ink-500 uppercase transition hover:text-ink-950';
const active = '!text-ink-950 after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-ink-900';
</script>

<template>
  <div class="contents print:hidden">
    <!-- Franja institucional -->
    <div v-if="!focus" class="bg-ink-900 text-white/85">
      <div class="mx-auto flex h-8 max-w-7xl items-center justify-between gap-4 px-4 text-[11px] tracking-[0.14em] uppercase sm:px-6">
        <span class="truncate"><span class="sm:hidden">FGJ Tamaulipas · Capacitación</span><span class="hidden sm:inline">Fiscalía General de Justicia del Estado de Tamaulipas</span></span>
        <span class="hidden shrink-0 md:block">Capacitación institucional</span>
      </div>
    </div>

    <header class="sticky top-0 z-40 border-b border-ink-200 bg-white">
      <div class="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 md:h-[76px]">
        <RouterLink to="/" class="flex shrink-0 items-center gap-4" aria-label="Ir al inicio">
          <img src="/logo_fgjtam.png" alt="Fiscalía General de Justicia del Estado de Tamaulipas" class="h-10 w-auto md:h-12" />
          <span class="hidden h-9 w-px bg-ink-200 lg:block" />
          <img src="/logo_fede.png" alt="Fiscalía Especializada en Delitos Electorales" class="hidden h-12 w-auto lg:block" />
        </RouterLink>

        <nav v-if="!focus" class="ml-auto hidden h-full items-center gap-8 md:flex" aria-label="Principal">
          <RouterLink to="/" :class="link" :exact-active-class="active">Inicio</RouterLink>
          <RouterLink v-if="!singleCourse" :to="{ name: 'catalog' }" :class="link" :exact-active-class="active">Cursos</RouterLink>
          <template v-if="showCourseLinks">
            <RouterLink :to="{ name: 'course', params: { courseId: course.id } }" :class="link" :exact-active-class="active">Contenido temático</RouterLink>
            <RouterLink :to="{ name: 'modules', params: { courseId: course.id } }" :class="link" :exact-active-class="active">Módulos</RouterLink>
          </template>
        </nav>

        <div class="ml-auto flex items-center md:ml-0">
          <div v-if="auth.user.value" class="relative">
            <button
              class="flex items-center gap-2.5 rounded-[3px] border border-ink-200 py-1.5 pr-2.5 pl-1.5 transition hover:border-ink-900"
              :aria-expanded="menuOpen"
              aria-haspopup="menu"
              @click="toggleMenu"
            >
              <span class="grid size-8 place-items-center rounded-[2px] bg-ink-900 text-xs font-semibold tracking-wider text-white">{{ auth.initials.value }}</span>
              <span class="hidden max-w-36 truncate text-sm font-semibold text-ink-900 sm:block">{{ auth.user.value.first_name }}</span>
              <ChevronDown :size="15" class="text-ink-500" />
            </button>
            <div v-if="menuOpen" class="fixed inset-0 z-40" @click="menuOpen = false" />
            <Transition name="page">
              <div v-if="menuOpen" role="menu" class="absolute right-0 z-50 mt-2 w-72 rounded-[4px] border border-ink-200 bg-white shadow-doc">
                <div class="border-b border-ink-200 p-4">
                  <p class="kicker">Sesión iniciada</p>
                  <p class="mt-1 font-serif text-lg font-semibold text-ink-950">{{ auth.fullName.value }}</p>
                  <p v-if="auth.user.value.email" class="mt-0.5 truncate text-sm text-ink-500">{{ auth.user.value.email }}</p>
                </div>
                <RouterLink
                  role="menuitem"
                  :to="{ name: 'modules', params: { courseId: course.id } }"
                  class="flex w-full items-center gap-2 border-b border-ink-100 px-4 py-3 text-sm font-semibold text-ink-800 hover:bg-ink-50"
                  @click="menuOpen = false"
                >
                  <LayoutList :size="16" /> Mis módulos
                </RouterLink>
                <RouterLink
                  v-if="isAdmin"
                  role="menuitem"
                  :to="{ name: 'admin' }"
                  class="flex w-full items-center gap-2 border-b border-ink-100 px-4 py-3 text-sm font-semibold text-ink-800 hover:bg-ink-50"
                  @click="menuOpen = false"
                >
                  <Shield :size="16" /> Panel de administración
                </RouterLink>
                <button role="menuitem" class="flex w-full items-center gap-2 px-4 py-3 text-sm font-semibold text-ink-800 hover:bg-ink-50" @click="signOut">
                  <LogOut :size="16" /> Cerrar sesión
                </button>
              </div>
            </Transition>
          </div>
          <div v-else-if="!focus" class="flex items-center gap-2">
            <RouterLink :to="{ name: 'register' }" class="btn-ghost hidden !min-h-10 !px-3 sm:inline-flex">Crear cuenta</RouterLink>
            <RouterLink :to="{ name: 'login' }" class="btn-primary !min-h-10">Iniciar sesión</RouterLink>
          </div>
        </div>
      </div>
    </header>
  </div>
</template>
