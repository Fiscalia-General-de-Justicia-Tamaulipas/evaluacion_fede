<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, ArrowUpRight } from '@lucide/vue';
import { catalog } from '../data/catalog';
import { useSession } from '../lib/store';
import { useCourseProgress } from '../composables/useCourseProgress';
import { roman, topicIcons } from '../lib/topics';
import CourseCard from '../components/CourseCard.vue';
import SectionHead from '../components/SectionHead.vue';
import SealMark from '../components/SealMark.vue';

const session = useSession();
const featured = computed(() => catalog[0]);
const { percent, next, started } = useCourseProgress(featured);

const fewCourses = computed(() => catalog.length < 3);
const totals = computed(() => ({
  courses: catalog.length,
  modules: catalog.reduce((t, c) => t + c.modules.length, 0),
  topics: catalog.reduce((t, c) => t + c.modules.reduce((s, m) => s + m.topics.length, 0), 0),
  questions: catalog.reduce((t, c) => t + c.modules.reduce((s, m) => s + (m.evaluation.enabled ? m.evaluation.questions : 0), 0), 0),
}));
const topics = computed(() => featured.value.modules.flatMap((m) => m.topics));

const steps = [
  { title: 'Identificación', text: 'Registro del nombre completo del participante, tal como debe constar en la evaluación.' },
  { title: 'Material del módulo', text: 'Reproducción íntegra del video. El avance se conserva si se interrumpe.' },
  { title: 'Evaluación', text: 'Reactivos de opción múltiple, con posibilidad de revisar antes del envío.' },
  { title: 'Registro', text: 'La participación queda asentada en la plataforma institucional.' },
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
    <section class="relative isolate overflow-hidden bg-ink-950 text-white">
      <div class="bg-hatch absolute inset-0 -z-10" />
      <SealMark class="logo-invert absolute top-1/2 -right-[8%] -z-10 hidden h-[130%] -translate-y-1/2 opacity-[0.06] lg:block" />

      <div class="mx-auto grid max-w-7xl gap-14 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.25fr_1fr] lg:items-end">
        <div class="animate-fade-up">
          <p class="kicker !text-white/50">Fiscalía Especializada en Delitos Electorales · Tamaulipas</p>
          <span class="mt-6 block h-px w-16 bg-white/40" />
          <h1 class="mt-8 font-serif text-4xl leading-[1.1] font-semibold !text-white sm:text-5xl lg:text-[3.6rem]">
            Programa de capacitación en materia electoral
          </h1>
          <p class="mt-7 max-w-xl text-lg leading-8 text-white/65">
            Formación institucional sobre el marco constitucional y legal de los delitos electorales, con material audiovisual y evaluación
            de conocimientos.
          </p>
          <div class="mt-10 flex flex-wrap gap-3">
            <RouterLink :to="next.to" class="btn-light !min-h-12 !px-7">{{ next.label }} <ArrowRight :size="17" /></RouterLink>
            <RouterLink :to="{ name: 'course', params: { courseId: featured.id } }" class="btn-outline-light !min-h-12 !px-7">Consultar temario</RouterLink>
          </div>
          <p v-if="session.participant.value" class="mt-8 text-sm text-white/55">
            Sesión de <span class="font-semibold text-white">{{ session.fullName.value }}</span>
            <template v-if="started"> · avance del curso: {{ percent }} %</template>
          </p>
        </div>

        <!-- Ficha del curso vigente -->
        <RouterLink
          :to="{ name: 'course', params: { courseId: featured.id } }"
          class="animate-fade-up group block border border-white/15 bg-white/[0.03] p-7 transition [animation-delay:120ms] hover:border-white/40 sm:p-8"
        >
          <div class="flex items-center justify-between">
            <span class="kicker !text-white/50">Curso vigente</span>
            <ArrowUpRight :size="18" class="text-white/50 transition group-hover:text-white" />
          </div>
          <h2 class="mt-5 font-serif text-2xl leading-snug font-semibold !text-white">{{ featured.title }}</h2>
          <ol class="mt-6 border-t border-white/10">
            <li v-for="m in featured.modules" :key="m.id" class="flex items-baseline gap-4 border-b border-white/10 py-4">
              <span class="w-8 font-serif text-lg text-white/40">{{ roman(m.number) }}</span>
              <span class="text-[15px] font-medium text-white/85">{{ m.title }}</span>
            </li>
          </ol>
          <p class="mt-5 text-sm text-white/45">{{ featured.modality }}</p>
        </RouterLink>
      </div>

      <!-- Cifras del catálogo (datos reales) -->
      <div class="border-t border-white/10">
        <dl class="mx-auto grid max-w-7xl grid-cols-2 px-4 sm:px-6 md:grid-cols-4">
          <div
            v-for="(s, i) in [
              { n: totals.courses, label: totals.courses === 1 ? 'Curso' : 'Cursos' },
              { n: totals.modules, label: totals.modules === 1 ? 'Módulo' : 'Módulos' },
              { n: totals.topics, label: 'Temas de estudio' },
              { n: totals.questions, label: 'Reactivos' },
            ]"
            :key="s.label"
            class="border-white/10 py-6 md:border-l md:px-8"
            :class="i === 0 ? 'md:border-l-0 md:pl-0' : ''"
          >
            <dd class="font-serif text-4xl font-semibold">{{ s.n }}</dd>
            <dt class="kicker mt-1 !text-white/45">{{ s.label }}</dt>
          </div>
        </dl>
      </div>
    </section>

    <!-- ============ 01 · PROCEDIMIENTO ============ -->
    <section class="mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-24">
      <SectionHead number="01" label="Procedimiento" />
      <div class="mt-10 grid gap-12 lg:grid-cols-[1fr_2fr]">
        <h2 v-reveal class="section-title">Cómo se acredita un módulo</h2>
        <ol class="grid border-t border-l border-ink-200 sm:grid-cols-2">
          <li v-for="(s, i) in steps" :key="s.title" v-reveal="i * 70" class="border-r border-b border-ink-200 p-7">
            <span class="font-serif text-5xl font-semibold text-ink-200">{{ String(i + 1).padStart(2, '0') }}</span>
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
          <p class="text-sm text-ink-500">{{ catalog.length }} {{ catalog.length === 1 ? 'curso publicado' : 'cursos publicados' }}</p>
        </div>
        <div class="mt-10 grid gap-6" :class="fewCourses ? '' : 'sm:grid-cols-2 lg:grid-cols-3'">
          <CourseCard v-for="c in catalog" :key="c.id" v-reveal :course="c" :featured="fewCourses" />
        </div>
        <p v-if="fewCourses" class="mt-6 border-l-2 border-ink-900 pl-4 text-sm text-ink-600">
          Los cursos que publique la Fiscalía se incorporarán a esta sección.
        </p>
      </div>
    </section>

    <!-- ============ 03 · CONTENIDO ============ -->
    <section class="mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-24">
      <SectionHead number="03" label="Contenido" />
      <div class="mt-10 grid gap-12 lg:grid-cols-[1fr_2fr]">
        <div v-reveal class="lg:sticky lg:top-32 lg:self-start">
          <h2 class="section-title">Temas de estudio</h2>
          <p class="mt-5 leading-8 text-ink-600">Del fundamento constitucional del sistema democrático a las etapas del proceso electoral.</p>
          <RouterLink :to="{ name: 'course', params: { courseId: featured.id } }" class="btn-outline mt-8">Ver temario completo <ArrowRight :size="16" /></RouterLink>
        </div>
        <ol class="border-t border-ink-900">
          <li v-for="(t, i) in topics" :key="t.title" v-reveal="(i % 3) * 60" class="group grid grid-cols-[3rem_1fr] gap-x-4 border-b border-ink-200 py-6 sm:grid-cols-[4rem_1fr_auto]">
            <span class="font-serif text-2xl text-ink-300 transition group-hover:text-ink-950">{{ String(i + 1).padStart(2, '0') }}</span>
            <div>
              <h3 class="flex items-center gap-3 text-xl font-semibold">
                <component :is="topicIcons[t.icon]" :size="19" :stroke-width="1.6" class="text-ink-400" /> {{ t.title }}
              </h3>
              <p class="mt-2 text-[15px] leading-7 text-ink-600">{{ t.description }}</p>
            </div>
            <span v-if="t.basis" class="tag col-start-2 mt-3 self-start justify-self-start border-ink-300 text-ink-600 sm:col-start-3 sm:mt-1">{{ t.basis }}</span>
          </li>
        </ol>
      </div>
    </section>

    <!-- ============ 04 · MARCO CONSTITUCIONAL ============ -->
    <section class="relative isolate overflow-hidden bg-ink-900 text-white">
      <div class="bg-hatch absolute inset-0 -z-10" />
      <div class="mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-24">
        <SectionHead number="04" label="Marco constitucional" dark />
        <div class="mt-10 grid gap-12 lg:grid-cols-[1fr_2fr]">
          <div v-reveal>
            <h2 class="section-title !text-white">Principios rectores de la función electoral</h2>
            <p class="mt-5 leading-8 text-white/60">Establecidos en la Constitución Política de los Estados Unidos Mexicanos, guían la actuación de las autoridades electorales.</p>
            <p class="kicker mt-6 !text-white/40">CPEUM · Artículo 41, base V</p>
          </div>
          <ul class="grid border-t border-l border-white/15 sm:grid-cols-2 lg:grid-cols-3">
            <li v-for="(p, i) in principles" :key="p.name" v-reveal="(i % 3) * 60" class="border-r border-b border-white/15 p-6">
              <span class="font-serif text-sm text-white/35">{{ roman(i + 1) }}</span>
              <h3 class="mt-3 text-xl font-semibold !text-white">{{ p.name }}</h3>
              <p class="mt-2 text-sm leading-6 text-white/55">{{ p.text }}</p>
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
          <p class="mt-3 text-ink-600">Identifíquese, reproduzca el material del módulo y responda la evaluación.</p>
        </div>
        <div class="flex flex-wrap gap-3">
          <RouterLink :to="next.to" class="btn-primary !min-h-12 !px-7">{{ next.label }} <ArrowRight :size="17" /></RouterLink>
          <RouterLink v-if="!session.participant.value" :to="{ name: 'login' }" class="btn-outline !min-h-12 !px-7">Ingresar</RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>
