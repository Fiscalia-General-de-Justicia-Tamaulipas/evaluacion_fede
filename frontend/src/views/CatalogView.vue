<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { ChevronRight, Search, X } from '@lucide/vue';
import { catalog, courseAreas } from '../data/catalog';
import CourseCard from '../components/CourseCard.vue';
import SealMark from '../components/SealMark.vue';

const areas = courseAreas();
const area = ref<string | null>(null);
const query = ref('');

// Los controles aparecen solo cuando aportan: búsqueda desde 4 cursos, filtro con 2 o más áreas.
const showSearch = catalog.length >= 4;
const showAreas = areas.length > 1;

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const results = computed(() => {
  const q = normalize(query.value.trim());
  return catalog.filter((c) => {
    if (area.value && c.area !== area.value) return false;
    if (!q) return true;
    const text = [c.title, c.area, c.description, ...c.modules.flatMap((m) => [m.title, ...m.topics.map((t) => t.title)])].join(' ');
    return normalize(text).includes(q);
  });
});
const wide = computed(() => results.value.length < 3);

function clear() {
  area.value = null;
  query.value = '';
}
const chip = 'h-9 shrink-0 rounded-[3px] border px-3.5 text-sm font-semibold transition';
</script>

<template>
  <div>
    <section class="relative isolate overflow-hidden bg-ink-900 text-white">
      <div class="bg-facets absolute inset-0 -z-10" />
      <SealMark class="logo-invert absolute top-1/2 -right-[6%] -z-10 hidden h-[150%] -translate-y-1/2 opacity-[0.07] lg:block" />
      <div class="mx-auto max-w-7xl px-4 pt-8 pb-12 sm:px-6 md:pt-12 md:pb-16">
        <nav class="flex items-center gap-1.5 text-xs tracking-wide text-white/75" aria-label="Migas de pan">
          <RouterLink to="/" class="hover:text-white">Inicio</RouterLink>
          <ChevronRight :size="13" />
          <span class="text-white">Cursos</span>
        </nav>
        <p class="kicker mt-8 !text-white/80">Oferta académica</p>
        <h1 class="mt-4 font-serif text-4xl font-semibold !text-white sm:text-5xl">Cursos disponibles</h1>
        <p class="mt-4 max-w-2xl text-lg leading-8 text-white/85">
          {{ catalog.length }} {{ catalog.length === 1 ? 'curso publicado' : 'cursos publicados' }} por la Fiscalía Especializada en Delitos Electorales.
        </p>
      </div>
    </section>

    <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-14">
      <!-- Herramientas -->
      <div v-if="showSearch || showAreas" class="flex flex-col gap-4 border-b border-ink-200 pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div v-if="showAreas" class="-mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filtrar por área">
          <button :class="[chip, !area ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-300 text-ink-700 hover:border-ink-900']" :aria-pressed="!area" @click="area = null">
            Todas <span class="ml-1 opacity-75">{{ catalog.length }}</span>
          </button>
          <button
            v-for="a in areas"
            :key="a.area"
            :class="[chip, area === a.area ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-300 text-ink-700 hover:border-ink-900']"
            :aria-pressed="area === a.area"
            @click="area = area === a.area ? null : a.area"
          >
            {{ a.area }} <span class="ml-1 opacity-75">{{ a.courses.length }}</span>
          </button>
        </div>
        <label v-if="showSearch" class="relative block w-full lg:w-80">
          <span class="sr-only">Buscar curso</span>
          <Search :size="17" class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-500" />
          <input
            v-model="query"
            type="search"
            placeholder="Buscar por curso o tema"
            class="h-11 w-full rounded-[3px] border border-ink-300 bg-white pr-10 pl-10 text-[15px] text-ink-950 outline-none placeholder:text-ink-500 focus:border-ink-900 focus:ring-2 focus:ring-ink-200"
          />
          <button v-if="query" class="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center text-ink-500 hover:text-ink-950" aria-label="Borrar búsqueda" @click="query = ''">
            <X :size="16" />
          </button>
        </label>
      </div>

      <p v-if="showSearch || showAreas" class="mt-6 text-sm text-ink-500" aria-live="polite">
        {{ results.length }} {{ results.length === 1 ? 'curso' : 'cursos' }}
        <template v-if="area"> en «{{ area }}»</template>
        <template v-if="query.trim()"> para «{{ query.trim() }}»</template>
      </p>

      <div v-if="results.length" class="mt-6 grid gap-6" :class="wide ? '' : 'sm:grid-cols-2 lg:grid-cols-3'">
        <CourseCard v-for="c in results" :key="c.id" :course="c" :featured="wide" />
      </div>
      <div v-else class="mt-6 border border-dashed border-ink-300 px-6 py-16 text-center">
        <p class="font-serif text-2xl font-semibold text-ink-950">Ningún curso coincide con la búsqueda</p>
        <p class="mt-2 text-ink-600">Pruebe con otro término o quite el filtro de área.</p>
        <button class="btn-outline mt-6" @click="clear">Ver todos los cursos</button>
      </div>
    </div>
  </div>
</template>
