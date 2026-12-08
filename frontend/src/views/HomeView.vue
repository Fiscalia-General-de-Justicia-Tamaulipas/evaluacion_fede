<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, type RouteLocationRaw } from 'vue-router';
import { ArrowRight, ArrowUpRight } from '@lucide/vue';
import { catalog, courseAreas, documentCount, MAX_ATTEMPTS, PASSING_SCORE, plainTitle, singleCourse, topicCount } from '../data/catalog';
import { useAuth } from '../lib/auth';
import { useActiveCourse, useCourseProgress } from '../composables/useCourseProgress';
import { roman } from '../lib/topics';
import CourseCard from '../components/CourseCard.vue';
import SectionHead from '../components/SectionHead.vue';
import SealMark from '../components/SealMark.vue';

const auth = useAuth();
const active = useActiveCourse();
// Curso de referencia: el que el participante tiene en curso o, si no hay, el primero del catálogo.
const featured = computed(() => active.value ?? catalog[0]);
const { percent, next } = useCourseProgress(featured);

/*
 * Cómo escala el inicio:
 * 1 curso   → ficha del curso en la portada, ficha amplia y su temario completo.
 * 2 cursos  → dos fichas amplias; el menú suma «Cursos».
 * 3 o más   → cuadrícula con los 3 primeros, enlace al catálogo (/cursos) y áreas de formación.
 */
const HOME_LIMIT = 3;
const wide = catalog.length < 3;
const shown = catalog.slice(0, HOME_LIMIT);
const areas = courseAreas();

const primary = computed<{ label: string; to: RouteLocationRaw }>(() =>
  singleCourse || active.value ? next.value : { label: 'Ver cursos disponibles', to: { name: 'catalog' } },
);
const secondary = computed<{ label: string; to: RouteLocationRaw } | null>(() => {
  if (singleCourse) return { label: 'Consultar temario', to: { name: 'course', params: { courseId: featured.value.id } } };
  if (active.value) return { label: 'Ver todos los cursos', to: { name: 'catalog' } };
  return auth.isAuthenticated.value ? null : { label: 'Crear cuenta', to: { name: 'register' } };
});

const moduleCount = catalog.reduce((t, c) => t + c.modules.length, 0);
const totals = computed(() => [
  { n: catalog.length, label: catalog.length === 1 ? 'Curso' : 'Cursos' },
  { n: moduleCount, label: moduleCount === 1 ? 'Módulo' : 'Módulos' },
  { n: catalog.reduce((t, c) => t + topicCount(c), 0), label: 'Temas de estudio' },
  { n: catalog.reduce((t, c) => t + documentCount(c), 0), label: 'Documentos de consulta' },
]);
const topics = computed(() =>
  featured.value.modules.flatMap((m) =>
    m.topics.map((t) => ({ ...t, module: m.number, subtitle: t.subtopics.map((x) => x.replace(/^[\d.]+\s*/, '').replace(/\.$/, '')).join(' · ') })),
  ),
);

const steps = [
  { title: 'Registro', text: 'Cuenta personal con CURP y correo electrónico verificado. El nombre registrado es el que aparece en la constancia.' },
  { title: 'Video del módulo', text: 'Reproducción completa, sin adelantar. Puede pausarse y retomarse; el avance se conserva.' },
  { title: 'Evaluación', text: `Opción múltiple. Se acredita con ${PASSING_SCORE} de 100 puntos y hay ${MAX_ATTEMPTS} intentos; las respuestas se guardan al contestar.` },
  { title: 'Constancia', text: 'Al acreditar todos los módulos, en orden, y responder la encuesta de satisfacción, se descarga en PDF con folio y código QR verificable.' },
];

// CPEUM, art. 41, base V, apartado A.
const principles = [
  { name: 'Certeza', text: 'Actos y resultados verificables y confiables.' },
  { name: 'Legalidad', text: 'Toda actuación con apego estricto a la ley.' },
  { name: 'Independencia', text: 'Decisiones libres de presiones externas.' },
  { name: 'Imparcialidad', text: 'Trato igual, sin favorecer a ninguna opción política.' },
  { name: 'Máxima publicidad', text: 'La información es pública, salvo las excepciones legales.' },
  { name: 'Objetividad', text: 'Actuar con base en hechos, no en preferencias.' },
];
</script>

<template>
  <div>
    <!-- ============ PORTADA ============ -->
    <section class="relative isolate overflow-hidden border-b border-ink-200 bg-paper">
      <div class="bg-facets-gray absolute inset-0 -z-10" />

      <div class="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-16">
        <div class="animate-fade-up">
          <p class="kicker">Fiscalía Especializada en Delitos Electorales · Tamaulipas</p>
          <span class="mt-6 block h-[3px] w-16 bg-ink-400" />
          <h1 class="mt-8 text-4xl leading-[1.1] font-semibold sm:text-5xl lg:text-[3.5rem]">Programa de capacitación en materia electoral</h1>
          <p class="mt-7 max-w-xl text-lg leading-8 text-ink-600">
            Formación institucional sobre el marco constitucional y legal de los delitos electorales, con material audiovisual y evaluación
            de conocimientos.
          </p>
          <div class="mt-10 flex flex-wrap gap-3">
            <RouterLink :to="primary.to" class="btn-primary !min-h-12 !px-7">{{ primary.label }} <ArrowRight :size="17" /></RouterLink>
            <RouterLink v-if="secondary" :to="secondary.to" class="btn-outline !min-h-12 !px-7">{{ secondary.label }}</RouterLink>
          </div>
          <p v-if="auth.user.value" class="mt-8 text-sm text-ink-600">
            Sesión de <span class="font-semibold text-ink-950">{{ auth.fullName.value }}</span>
            <template v-if="active"> · {{ active.shortTitle }}: {{ percent }} %</template>
          </p>
        </div>

        <!-- Un curso: su ficha -->
        <RouterLink
          v-if="singleCourse"
          :to="{ name: 'course', params: { courseId: featured.id } }"
          class="animate-fade-up group relative isolate block overflow-hidden bg-ink-900 p-7 text-white shadow-doc [animation-delay:120ms] sm:p-9"
        >
          <div class="bg-facets absolute inset-0 -z-10" />
          <SealMark class="logo-invert absolute -right-[22%] -bottom-[20%] -z-10 h-[85%] opacity-[0.08]" />
          <div class="flex items-center justify-between">
            <span class="kicker !text-white/80">Curso vigente</span>
            <ArrowUpRight :size="18" class="text-white/75 transition group-hover:text-white" />
          </div>
          <h2 class="mt-5 font-serif text-2xl leading-snug font-semibold !text-white">{{ featured.title }}</h2>
          <ol class="mt-6 border-t border-white/25">
            <li v-for="m in featured.modules" :key="m.id" class="flex items-baseline gap-4 border-b border-white/25 py-4">
              <span class="w-8 font-serif text-lg text-white/70">{{ roman(m.number) }}</span>
              <span class="text-[15px] font-medium text-white">{{ m.title }}</span>
            </li>
          </ol>
          <p v-if="featured.speaker" class="mt-5 text-sm text-white/85">Imparte: {{ featured.speaker.name }}</p>
          <p class="mt-1 text-sm text-white/80">{{ featured.modality }}</p>
        </RouterLink>

        <!-- Varios cursos: la oferta vigente -->
        <div v-else class="animate-fade-up relative isolate overflow-hidden bg-ink-900 text-white shadow-doc [animation-delay:120ms]">
          <div class="bg-facets absolute inset-0 -z-10" />
          <div class="flex items-center justify-between px-7 pt-7 sm:px-8">
            <span class="kicker !text-white/80">Oferta vigente</span>
            <span class="text-sm text-white/80">{{ catalog.length }} cursos</span>
          </div>
          <ul class="mt-5 border-t border-white/25">
            <li v-for="c in catalog.slice(0, 4)" :key="c.id" class="border-b border-white/25">
              <RouterLink :to="{ name: 'course', params: { courseId: c.id } }" class="group flex items-start gap-4 px-7 py-4 transition hover:bg-white/[0.08] sm:px-8">
                <span class="min-w-0 flex-1">
                  <span class="kicker block !text-white/75">{{ c.area }}</span>
                  <span class="mt-1 block font-serif text-lg leading-snug font-semibold text-white">{{ c.shortTitle }}</span>
                </span>
                <ArrowUpRight :size="17" class="mt-1 shrink-0 text-white/75 transition group-hover:text-white" />
              </RouterLink>
            </li>
          </ul>
          <RouterLink :to="{ name: 'catalog' }" class="flex items-center justify-between px-7 py-5 text-sm font-semibold hover:underline sm:px-8">
            Ver los {{ catalog.length }} cursos <ArrowRight :size="16" />
          </RouterLink>
        </div>
      </div>

      <!-- Cifras del catálogo (datos reales) -->
      <div class="border-t border-ink-200 bg-white">
        <dl class="mx-auto grid max-w-7xl grid-cols-2 px-4 sm:px-6 md:grid-cols-4">
          <div v-for="(s, i) in totals" :key="s.label" class="border-ink-200 py-6 md:border-l md:px-8" :class="i === 0 ? 'md:border-l-0 md:pl-0' : ''">
            <dd class="font-serif text-4xl font-semibold text-ink-900">{{ s.n }}</dd>
            <dt class="kicker mt-1">{{ s.label }}</dt>
          </div>
        </dl>
      </div>
    </section>

    <!-- ============ 01 · PROCEDIMIENTO ============ -->
    <section class="mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-24">
      <SectionHead number="01" label="Procedimiento" />
      <div class="mt-10 grid gap-12 lg:grid-cols-[1fr_2fr]">
        <h2 v-reveal class="section-title">Cómo se acredita el curso</h2>
        <ol class="grid border-t border-l border-ink-200 sm:grid-cols-2">
          <li v-for="(s, i) in steps" :key="s.title" v-reveal="i * 70" class="border-r border-b border-ink-200 p-7">
            <span class="font-serif text-5xl font-semibold text-ink-300">{{ String(i + 1).padStart(2, '0') }}</span>
            <h3 class="mt-4 text-xl font-semibold">{{ s.title }}</h3>
            <p class="mt-2 text-[15px] leading-7 text-ink-600">{{ s.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- ============ 02 · OFERTA ============ -->
    <section id="cursos" class="scroll-mt-28 border-y border-ink-200 bg-paper">
      <div class="mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-24">
        <SectionHead number="02" label="Oferta académica" />
        <div class="mt-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <h2 v-reveal class="section-title">Cursos disponibles</h2>
          <RouterLink v-if="!singleCourse" :to="{ name: 'catalog' }" class="text-sm font-semibold text-ink-900 underline underline-offset-4 hover:text-ink-950">
            Ver los {{ catalog.length }} cursos
          </RouterLink>
          <p v-else class="text-sm text-ink-500">1 curso publicado</p>
        </div>
        <div class="mt-10 grid gap-6" :class="wide ? '' : 'sm:grid-cols-2 lg:grid-cols-3'">
          <CourseCard v-for="c in shown" :key="c.id" v-reveal :course="c" :featured="wide" />
        </div>
        <p v-if="singleCourse" class="mt-6 border-l-2 border-ink-400 pl-4 text-sm text-ink-600">
          Los cursos que publique la Fiscalía se incorporarán a esta sección.
        </p>
        <div v-else-if="catalog.length > HOME_LIMIT" class="mt-10 text-center">
          <RouterLink :to="{ name: 'catalog' }" class="btn-outline !min-h-12 !px-7">Ver los {{ catalog.length }} cursos <ArrowRight :size="16" /></RouterLink>
        </div>
      </div>
    </section>

    <!-- ============ 03 · CONTENIDO ============ -->
    <section class="mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-24">
      <SectionHead number="03" :label="singleCourse ? 'Contenido' : 'Áreas de formación'" />
      <div class="mt-10 grid gap-12 lg:grid-cols-[1fr_2fr]">
        <div v-reveal class="lg:sticky lg:top-32 lg:self-start">
          <template v-if="singleCourse">
            <h2 class="section-title">Temas de estudio</h2>
            <p class="mt-5 leading-8 text-ink-600">Plan de estudios oficial: del derecho electoral y el análisis de los delitos electorales a la integración de la carpeta de investigación y la prevención del delito.</p>
            <RouterLink :to="{ name: 'course', params: { courseId: featured.id } }" class="btn-outline mt-8">Ver temario completo <ArrowRight :size="16" /></RouterLink>
          </template>
          <template v-else>
            <h2 class="section-title">Áreas de formación</h2>
            <p class="mt-5 leading-8 text-ink-600">Los cursos se agrupan por área temática. Cada curso tiene su propio temario y evaluación.</p>
            <RouterLink :to="{ name: 'catalog' }" class="btn-outline mt-8">Ir al catálogo <ArrowRight :size="16" /></RouterLink>
          </template>
        </div>

        <ol v-if="singleCourse" class="border-t-2 border-ink-900">
          <li v-for="(t, i) in topics" :key="t.title" v-reveal="(i % 3) * 60" class="group grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 border-b border-ink-200 py-6 sm:grid-cols-[4rem_minmax(0,1fr)_auto]">
            <span class="font-serif text-2xl text-ink-400 transition group-hover:text-ink-900">{{ String(i + 1).padStart(2, '0') }}</span>
            <div>
              <h3 class="text-xl font-semibold">{{ plainTitle(t.title) }}</h3>
              <p v-if="t.subtitle" class="mt-2 text-[15px] leading-7 text-ink-600">{{ t.subtitle }}.</p>
            </div>
            <span class="tag col-start-2 mt-3 self-start justify-self-start border-ink-300 text-ink-600 sm:col-start-3 sm:mt-1">Módulo {{ roman(t.module) }}</span>
          </li>
        </ol>
        <ol v-else class="border-t-2 border-ink-900">
          <li v-for="(a, i) in areas" :key="a.area" v-reveal="(i % 3) * 60" class="grid grid-cols-[3rem_1fr] gap-x-4 border-b border-ink-200 py-6 sm:grid-cols-[4rem_1fr_auto]">
            <span class="font-serif text-2xl text-ink-400">{{ roman(i + 1) }}</span>
            <div>
              <h3 class="text-xl font-semibold">{{ a.area }}</h3>
              <ul class="mt-3 space-y-1.5">
                <li v-for="c in a.courses" :key="c.id">
                  <RouterLink :to="{ name: 'course', params: { courseId: c.id } }" class="text-[15px] text-ink-600 hover:text-ink-950 hover:underline">{{ c.title }}</RouterLink>
                </li>
              </ul>
            </div>
            <span class="tag col-start-2 mt-3 self-start justify-self-start border-ink-300 text-ink-600 sm:col-start-3 sm:mt-1">
              {{ a.courses.length }} {{ a.courses.length === 1 ? 'curso' : 'cursos' }}
            </span>
          </li>
        </ol>
      </div>
    </section>

    <!-- ============ 04 · MARCO CONSTITUCIONAL ============ -->
    <section class="relative isolate overflow-hidden bg-ink-900 text-white">
      <div class="bg-facets absolute inset-0 -z-10" />
      <div class="mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-24">
        <SectionHead number="04" label="Marco constitucional" dark />
        <div class="mt-10 grid gap-12 lg:grid-cols-[1fr_2fr]">
          <div v-reveal>
            <h2 class="section-title !text-white">Principios rectores de la función electoral</h2>
            <p class="mt-5 leading-8 text-white/85">Establecidos en la Constitución Política de los Estados Unidos Mexicanos, guían la actuación de las autoridades electorales.</p>
            <p class="kicker mt-6 !text-white/75">CPEUM · Artículo 41, base V</p>
          </div>
          <ul class="grid border-t border-l border-white/25 sm:grid-cols-2 lg:grid-cols-3">
            <li v-for="(p, i) in principles" :key="p.name" v-reveal="(i % 3) * 60" class="border-r border-b border-white/25 p-6">
              <span class="font-serif text-sm text-white/70">{{ roman(i + 1) }}</span>
              <h3 class="mt-3 text-xl font-semibold !text-white">{{ p.name }}</h3>
              <p class="mt-2 text-sm leading-6 text-white/80">{{ p.text }}</p>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <!-- ============ CIERRE ============ -->
    <section class="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
      <div v-reveal class="flex flex-col gap-8 border-y-2 border-ink-900 py-12 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 class="font-serif text-3xl font-semibold">Inicie su capacitación</h2>
          <p class="mt-3 text-ink-600">Cree su cuenta, vea el video de cada módulo y acredite la evaluación para obtener su constancia.</p>
        </div>
        <div class="flex flex-wrap gap-3">
          <RouterLink :to="primary.to" class="btn-primary !min-h-12 !px-7">{{ primary.label }} <ArrowRight :size="17" /></RouterLink>
          <RouterLink v-if="!auth.isAuthenticated.value" :to="{ name: 'login' }" class="btn-outline !min-h-12 !px-7">Iniciar sesión</RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>
