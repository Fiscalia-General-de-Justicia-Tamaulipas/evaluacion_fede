<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { catalog, singleCourse } from '../data/catalog';

const course = catalog[0];
const year = new Date().getFullYear();
</script>

<template>
  <footer class="relative isolate mt-20 overflow-hidden bg-ink-900 text-white/85 print:hidden">
    <div class="bg-facets absolute inset-0 -z-10 opacity-70" />
    <div class="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
      <div>
        <div class="flex items-center gap-5">
          <img src="/logo_fgjtam.png" alt="FGJ Tamaulipas" class="logo-invert h-12 w-auto" />
          <span class="h-9 w-px bg-white/30" />
          <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="logo-invert h-12 w-auto" />
        </div>
        <p class="mt-6 max-w-sm text-sm leading-7">
          Plataforma de capacitación institucional de la Fiscalía Especializada en Delitos Electorales del Estado de Tamaulipas.
        </p>
      </div>
      <div>
        <p class="kicker !text-white/75">Plataforma</p>
        <ul class="mt-4 space-y-2.5 text-sm">
          <li><RouterLink to="/" class="hover:text-white hover:underline">Inicio</RouterLink></li>
          <li v-if="!singleCourse"><RouterLink :to="{ name: 'catalog' }" class="hover:text-white hover:underline">Cursos</RouterLink></li>
          <template v-else>
            <li><RouterLink :to="{ name: 'course', params: { courseId: course.id } }" class="hover:text-white hover:underline">Contenido temático</RouterLink></li>
            <li><RouterLink :to="{ name: 'modules', params: { courseId: course.id } }" class="hover:text-white hover:underline">Módulos</RouterLink></li>
          </template>
          <li><RouterLink :to="{ name: 'login' }" class="hover:text-white hover:underline">Iniciar sesión</RouterLink></li>
          <li><RouterLink :to="{ name: 'register' }" class="hover:text-white hover:underline">Crear cuenta</RouterLink></li>
        </ul>
      </div>
      <div>
        <p class="kicker !text-white/75">Institución</p>
        <ul class="mt-4 space-y-2.5 text-sm">
          <li>Fiscalía General de Justicia del Estado de Tamaulipas</li>
          <li>Fiscalía Especializada en Delitos Electorales</li>
          <li class="pt-2"><span class="text-white/75">¿Tiene una constancia?</span> Escanee su código QR para verificarla.</li>
        </ul>
      </div>
    </div>
    <div class="border-t border-white/20">
      <p class="mx-auto max-w-7xl px-4 py-5 text-xs tracking-wide text-white/75 sm:px-6">© {{ year }} Fiscalía General de Justicia del Estado de Tamaulipas</p>
    </div>
  </footer>
</template>
