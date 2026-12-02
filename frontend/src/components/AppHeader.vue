<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { LogOut, ChevronDown } from '@lucide/vue';
import { useSession } from '../lib/store';
import { useCurrentCourse } from '../composables/useCurrentCourse';

defineProps<{ focus?: boolean }>();

const session = useSession();
const router = useRouter();
const { course } = useCurrentCourse();
const menuOpen = ref(false);

function signOut() {
  menuOpen.value = false;
  session.signOut();
  router.push({ name: 'home' });
}

const linkClass =
  'rounded-lg px-3 py-2 text-sm font-medium text-ink-600 transition hover:bg-ink-100 hover:text-ink-900';
const activeClass = '!bg-ink-100 !text-ink-900';
</script>

<template>
  <header class="print:hidden sticky top-0 z-40 border-b border-ink-200/80 bg-white/90 backdrop-blur-lg">
    <div class="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 md:h-[72px]">
      <RouterLink to="/" class="flex shrink-0 items-center gap-3" aria-label="Ir al inicio">
        <img src="/logo_fgjtam.png" alt="Fiscalía General de Justicia del Estado de Tamaulipas" class="h-10 w-auto md:h-12" />
        <span class="hidden h-8 w-px bg-ink-200 lg:block" />
        <img src="/logo_fede.png" alt="Fiscalía Especializada en Delitos Electorales" class="hidden h-11 w-auto lg:block" />
      </RouterLink>

      <nav v-if="!focus" class="ml-6 hidden items-center gap-1 md:flex" aria-label="Principal">
        <RouterLink to="/" :class="linkClass" :exact-active-class="activeClass">Inicio</RouterLink>
        <RouterLink :to="{ name: 'course', params: { courseId: course.id } }" :class="linkClass" :exact-active-class="activeClass">
          Contenido temático
        </RouterLink>
        <RouterLink :to="{ name: 'modules', params: { courseId: course.id } }" :class="linkClass" :exact-active-class="activeClass">
          Módulos
        </RouterLink>
      </nav>

      <div class="ml-auto flex items-center gap-2">
        <template v-if="session.participant.value">
          <div class="relative">
            <button
              class="flex items-center gap-2 rounded-full border border-ink-200 bg-white py-1 pr-2 pl-1 transition hover:border-ink-300"
              :aria-expanded="menuOpen"
              aria-haspopup="menu"
              @click="menuOpen = !menuOpen"
            >
              <span class="grid size-8 place-items-center rounded-full bg-ink-900 text-xs font-bold text-white">
                {{ session.initials.value }}
              </span>
              <span class="hidden max-w-40 truncate text-sm font-medium text-ink-800 sm:block">
                {{ session.participant.value.first_name }}
              </span>
              <ChevronDown :size="16" class="text-ink-500" />
            </button>
            <Transition name="page">
              <div
                v-if="menuOpen"
                role="menu"
                class="absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-xl shadow-ink-900/10"
              >
                <div class="border-b border-ink-100 p-4">
                  <p class="eyebrow">Participante</p>
                  <p class="mt-1 font-semibold text-ink-900">{{ session.fullName.value }}</p>
                </div>
                <button role="menuitem" class="flex w-full items-center gap-2 px-4 py-3 text-sm font-medium text-accent-700 hover:bg-accent-50" @click="signOut">
                  <LogOut :size="16" /> Cerrar sesión
                </button>
              </div>
            </Transition>
            <div v-if="menuOpen" class="fixed inset-0 -z-10" @click="menuOpen = false" />
          </div>
        </template>
        <RouterLink v-else-if="!focus" :to="{ name: 'login' }" class="btn-dark !min-h-10 !px-4">Ingresar</RouterLink>
      </div>
    </div>
  </header>
</template>
