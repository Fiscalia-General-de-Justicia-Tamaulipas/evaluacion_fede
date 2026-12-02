<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import {
  ArrowRight,
  UserRoundCheck,
  MonitorPlay,
  ListChecks,
  FileCheck2,
  ShieldCheck,
  Landmark,
  Sparkles,
  Smartphone,
} from '@lucide/vue';
import { catalog } from '../data/catalog';
import { useSession } from '../lib/store';
import { useCourseProgress } from '../composables/useCourseProgress';
import CourseCard from '../components/CourseCard.vue';
import ProgressRing from '../components/ProgressRing.vue';

const session = useSession();
const featured = computed(() => catalog[0]);
const { percent, next, started } = useCourseProgress(featured);

// Con 1–2 cursos se usa la tarjeta amplia; con más, una cuadrícula.
const fewCourses = computed(() => catalog.length < 3);
const totals = computed(() => ({
  courses: catalog.length,
  modules: catalog.reduce((t, c) => t + c.modules.length, 0),
  topics: catalog.reduce((t, c) => t + c.modules.reduce((s, m) => s + m.topics.length, 0), 0),
  questions: catalog.reduce((t, c) => t + c.modules.reduce((s, m) => s + (m.evaluation.enabled ? m.evaluation.questions : 0), 0), 0),
}));
const allTopics = computed(() => featured.value.modules.flatMap((m) => m.topics.map((t) => ({ ...t, module: m.number }))));

const steps = [
  { icon: UserRoundCheck, title: 'Identifícate', text: 'Registra tu nombre completo tal como debe aparecer en tu registro.' },
  { icon: MonitorPlay, title: 'Ve el video', text: 'Reproduce el material del módulo completo. Tu avance se guarda si sales.' },
  { icon: ListChecks, title: 'Responde', text: 'Contesta la evaluación pregunta por pregunta y revisa tus respuestas.' },
  { icon: FileCheck2, title: 'Queda registrado', text: 'Tu participación se registra en la plataforma institucional.' },
];

// CPEUM, art. 41, base V, apartado A.
const principles = ['Certeza', 'Legalidad', 'Independencia', 'Imparcialidad', 'Máxima publicidad', 'Objetividad'];
</script>

<template>
  <div>
    <!-- HERO -->
    <section class="relative isolate overflow-hidden bg-ink-950 text-white">
      <div class="bg-grid absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" />
      <div class="absolute top-0 left-1/4 -z-10 size-[32rem] -translate-y-1/2 rounded-full bg-accent-600/35 blur-[120px]" />
      <div class="absolute right-0 bottom-0 -z-10 size-80 translate-x-1/3 rounded-full bg-gold-500/15 blur-[100px]" />
      <img
        src="/logo_fgjtam.png"
        alt=""
        aria-hidden="true"
        class="logo-invert pointer-events-none absolute top-1/2 -right-40 -z-10 hidden h-[34rem] w-auto -translate-y-1/2 opacity-[0.04] lg:block"
      />

      <div class="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-[1.15fr_1fr] lg:py-24">
        <div class="animate-fade-up">
          <span class="chip bg-white/10 text-white/90 ring-1 ring-white/15">
            <Sparkles :size="14" class="text-gold-300" /> Plataforma de capacitación institucional
          </span>
          <h1 class="mt-6 text-4xl leading-[1.05] font-extrabold tracking-tight text-balance sm:text-5xl lg:text-6xl">
            Formación electoral con
            <span class="bg-gradient-to-r from-accent-300 to-gold-300 bg-clip-text text-transparent">fundamento constitucional</span>
          </h1>
          <p class="mt-6 max-w-xl text-base leading-7 text-white/70 sm:text-lg">
            Capacitación de la Fiscalía Especializada en Delitos Electorales de Tamaulipas: aprende con video, demuestra lo
            aprendido y deja constancia de tu participación.
          </p>
          <div class="mt-8 flex flex-col gap-3 sm:flex-row">
            <RouterLink :to="next.to" class="btn-primary !min-h-12 !px-6 text-base">
              {{ next.label }} <ArrowRight :size="18" />
            </RouterLink>
            <RouterLink :to="{ name: 'course', params: { courseId: featured.id } }" class="btn !min-h-12 border border-white/20 text-white hover:bg-white/10">
              Ver contenido temático
            </RouterLink>
          </div>
          <p v-if="session.participant.value" class="mt-6 text-sm text-white/60">
            Hola, <span class="font-semibold text-white">{{ session.participant.value.first_name }}</span>.
            {{ started ? 'Retoma donde te quedaste.' : 'Todo listo para comenzar.' }}
          </p>
        </div>

        <!-- Panel destacado del curso -->
        <RouterLink
          :to="{ name: 'course', params: { courseId: featured.id } }"
          class="animate-fade-up group relative block rounded-3xl border border-white/10 bg-white/[0.04] p-2 backdrop-blur-sm [animation-delay:120ms] hover:border-white/20"
        >
          <div class="rounded-[20px] bg-gradient-to-br from-white/[0.08] to-transparent p-6 sm:p-7">
            <div class="flex items-start justify-between gap-4">
              <div>
                <p class="text-xs font-semibold tracking-[0.2em] text-gold-300 uppercase">Curso disponible</p>
                <h2 class="mt-3 text-xl leading-snug font-bold text-balance">{{ featured.title }}</h2>
              </div>
              <ProgressRing :value="percent" dark :size="60" />
            </div>
            <ol class="mt-6 space-y-3">
              <li v-for="m in featured.modules" :key="m.id" class="rounded-2xl bg-white/[0.06] p-4">
                <p class="text-xs font-semibold text-white/50">Módulo {{ m.number }}</p>
                <p class="mt-1 font-semibold">{{ m.title }}</p>
                <div class="mt-3 flex flex-wrap gap-2">
                  <span v-for="t in m.topics.slice(0, 3)" :key="t.title" class="rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white/80">
                    {{ t.title }}
                  </span>
                  <span v-if="m.topics.length > 3" class="rounded-full px-2.5 py-1 text-[11px] text-white/50">+{{ m.topics.length - 3 }} temas</span>
                </div>
              </li>
            </ol>
            <div class="mt-5 flex items-center justify-between text-sm text-white/60">
              <span>{{ featured.modality }}</span>
              <span class="flex items-center gap-1 font-semibold text-white transition group-hover:gap-2">Explorar <ArrowRight :size="16" /></span>
            </div>
          </div>
        </RouterLink>
      </div>

      <!-- Datos reales del catálogo -->
      <div class="border-t border-white/10 bg-black/20">
        <dl class="mx-auto grid max-w-7xl grid-cols-2 divide-white/10 px-4 sm:px-6 md:grid-cols-4 md:divide-x">
          <div class="py-5 md:px-6">
            <dd class="text-2xl font-bold sm:text-3xl">{{ totals.courses }}</dd>
            <dt class="text-xs text-white/50 sm:text-sm">{{ totals.courses === 1 ? 'curso institucional' : 'cursos institucionales' }}</dt>
          </div>
          <div class="py-5 md:px-6">
            <dd class="text-2xl font-bold sm:text-3xl">{{ totals.topics }}</dd>
            <dt class="text-xs text-white/50 sm:text-sm">temas de derecho electoral</dt>
          </div>
          <div class="py-5 md:px-6">
            <dd class="text-2xl font-bold sm:text-3xl">{{ totals.questions }}</dd>
            <dt class="text-xs text-white/50 sm:text-sm">reactivos de evaluación</dt>
          </div>
          <div class="py-5 md:px-6">
            <dd class="flex items-center gap-2 text-2xl font-bold sm:text-3xl"><Smartphone :size="24" class="text-gold-300" /> 100%</dd>
            <dt class="text-xs text-white/50 sm:text-sm">en línea, desde cualquier dispositivo</dt>
          </div>
        </dl>
      </div>
    </section>

    <!-- CÓMO FUNCIONA -->
    <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-20">
      <div class="max-w-2xl">
        <p class="eyebrow">Ruta de acreditación</p>
        <h2 class="mt-2 text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">Cuatro pasos, sin complicaciones</h2>
      </div>
      <ol class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <li v-for="(s, i) in steps" :key="s.title" class="card relative p-6">
          <span class="absolute top-5 right-5 text-5xl font-black text-ink-100">{{ i + 1 }}</span>
          <span class="relative grid size-11 place-items-center rounded-xl bg-accent-50 text-accent-700"><component :is="s.icon" :size="22" /></span>
          <h3 class="relative mt-5 font-bold text-ink-900">{{ s.title }}</h3>
          <p class="relative mt-2 text-sm leading-6 text-ink-500">{{ s.text }}</p>
        </li>
      </ol>
    </section>

    <!-- CATÁLOGO -->
    <section id="cursos" class="scroll-mt-24 border-y border-ink-200/70 bg-white">
      <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-20">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p class="eyebrow">Catálogo</p>
            <h2 class="mt-2 text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">Cursos disponibles</h2>
          </div>
          <p class="text-sm text-ink-500">{{ catalog.length }} {{ catalog.length === 1 ? 'curso publicado' : 'cursos publicados' }}</p>
        </div>
        <div class="mt-10 grid gap-6" :class="fewCourses ? '' : 'sm:grid-cols-2 lg:grid-cols-3'">
          <CourseCard v-for="c in catalog" :key="c.id" :course="c" :featured="fewCourses" />
        </div>
        <p v-if="fewCourses" class="mt-6 flex items-center gap-2 rounded-xl border border-dashed border-ink-300 px-4 py-3 text-sm text-ink-500">
          <Sparkles :size="16" class="shrink-0 text-gold-500" />
          Cuando se publiquen nuevos cursos de la Fiscalía, aparecerán en esta sección.
        </p>
      </div>
    </section>

    <!-- LO QUE APRENDERÁS -->
    <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-20">
      <div class="grid gap-10 lg:grid-cols-[1fr_2fr]">
        <div class="lg:sticky lg:top-28 lg:self-start">
          <p class="eyebrow">Contenido</p>
          <h2 class="mt-2 text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">Lo que aprenderás</h2>
          <p class="mt-4 leading-7 text-ink-500">
            Los temas que el curso aborda, del marco constitucional a las etapas del proceso electoral.
          </p>
          <RouterLink :to="{ name: 'course', params: { courseId: featured.id } }" class="btn-outline mt-6">
            Ver temario completo <ArrowRight :size="16" />
          </RouterLink>
        </div>
        <ul class="grid gap-4 sm:grid-cols-2">
          <li v-for="(t, i) in allTopics" :key="t.title" class="card group p-5 transition hover:border-accent-200">
            <div class="flex items-center justify-between">
              <span class="text-sm font-bold text-accent-600">{{ String(i + 1).padStart(2, '0') }}</span>
              <span v-if="t.basis" class="chip bg-ink-100 text-ink-600">{{ t.basis }}</span>
            </div>
            <h3 class="mt-3 font-semibold text-ink-900">{{ t.title }}</h3>
            <p class="mt-1.5 text-sm leading-6 text-ink-500">{{ t.description }}</p>
          </li>
        </ul>
      </div>
    </section>

    <!-- ENFOQUE CONSTITUCIONAL -->
    <section class="px-4 sm:px-6">
      <div class="relative isolate mx-auto max-w-7xl overflow-hidden rounded-3xl bg-ink-900 px-6 py-12 text-white sm:px-10 md:py-16">
        <div class="bg-grid absolute inset-0 -z-10 opacity-60" />
        <div class="absolute -bottom-24 -left-24 -z-10 size-80 rounded-full bg-accent-600/30 blur-3xl" />
        <div class="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <span class="grid size-12 place-items-center rounded-2xl bg-white/10"><Landmark :size="24" class="text-gold-300" /></span>
            <h2 class="mt-5 text-3xl font-bold tracking-tight text-balance">Principios rectores de la función electoral</h2>
            <p class="mt-4 leading-7 text-white/65">
              La Constitución Política de los Estados Unidos Mexicanos establece los principios que guían a las autoridades
              electorales. Son la base de la capacitación.
            </p>
            <p class="mt-3 text-xs font-semibold tracking-wider text-white/40 uppercase">CPEUM · Artículo 41</p>
          </div>
          <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <li v-for="p in principles" :key="p" class="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] p-4 text-sm font-semibold">
              <ShieldCheck :size="18" class="shrink-0 text-gold-300" /> {{ p }}
            </li>
          </ul>
        </div>
      </div>
    </section>

    <!-- CTA -->
    <section class="mx-auto max-w-3xl px-4 pt-16 text-center sm:px-6 md:pt-20">
      <h2 class="text-3xl font-bold tracking-tight text-ink-900 text-balance">¿Listo para acreditar el módulo?</h2>
      <p class="mt-3 text-ink-500">El video y la evaluación funcionan igual en computadora, tableta o celular.</p>
      <RouterLink :to="next.to" class="btn-primary mt-7 !min-h-12 !px-7 text-base">{{ next.label }} <ArrowRight :size="18" /></RouterLink>
    </section>
  </div>
</template>
