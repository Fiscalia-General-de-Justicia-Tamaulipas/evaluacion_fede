<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { catalog } from '../data/catalog';

const course = catalog[0];
const year = new Date().getFullYear();
</script>

<template>
  <footer class="mt-20 bg-ink-950 text-ink-400 print:hidden">
    <div class="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
      <div>
        <div class="flex items-center gap-5">
          <img src="/logo_fgjtam.png" alt="FGJ Tamaulipas" class="logo-invert h-12 w-auto opacity-90" />
          <span class="h-9 w-px bg-white/15" />
          <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="logo-invert h-12 w-auto opacity-90" />
        </div>
        <p class="mt-6 max-w-sm text-sm leading-7">
          Plataforma de capacitación institucional de la Fiscalía Especializada en Delitos Electorales del Estado de Tamaulipas.
        </p>
      </div>
      <div>
        <p class="kicker !text-white/50">Plataforma</p>
        <ul class="mt-4 space-y-2.5 text-sm">
          <li><RouterLink to="/" class="hover:text-white">Inicio</RouterLink></li>
          <li><RouterLink :to="{ name: 'course', params: { courseId: course.id } }" class="hover:text-white">Contenido temático</RouterLink></li>
          <li><RouterLink :to="{ name: 'modules', params: { courseId: course.id } }" class="hover:text-white">Módulos</RouterLink></li>
          <li><RouterLink :to="{ name: 'login' }" class="hover:text-white">Ingresar</RouterLink></li>
        </ul>
      </div>
      <div>
        <p class="kicker !text-white/50">Institución</p>
        <ul class="mt-4 space-y-2.5 text-sm">
          <li>Fiscalía General de Justicia del Estado de Tamaulipas</li>
          <li>Fiscalía Especializada en Delitos Electorales</li>
        </ul>
      </div>
    </div>
    <div class="border-t border-white/10">
      <p class="mx-auto max-w-7xl px-4 py-5 text-xs tracking-wide text-ink-500 sm:px-6">© {{ year }} Fiscalía General de Justicia del Estado de Tamaulipas</p>
    </div>
  </footer>
</template>
