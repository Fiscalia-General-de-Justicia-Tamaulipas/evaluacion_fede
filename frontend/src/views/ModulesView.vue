<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { Check, UserRoundCheck, MonitorPlay, ListChecks, FileCheck2, Lightbulb } from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { moduleKey, useSession } from '../lib/store';
import CourseHeader from '../components/CourseHeader.vue';
import ModuleCard from '../components/ModuleCard.vue';

const { course } = useCurrentCourse();
const session = useSession();
const single = computed(() => course.value.modules.length === 1);

// Ruta del módulo activo (el primero sin concluir).
const active = computed(
  () => course.value.modules.find((m) => session.status(moduleKey(course.value.id, m.id)) !== 'concluido') ?? course.value.modules[0],
);
const steps = computed(() => {
  const p = session.peek(moduleKey(course.value.id, active.value.id));
  const loggedIn = !!session.participant.value;
  return [
    { icon: UserRoundCheck, title: 'Identificación', detail: loggedIn ? session.fullName.value : 'Registra tu nombre completo', done: loggedIn },
    { icon: MonitorPlay, title: 'Video completo', detail: p.videoDone ? 'Visto hasta el final' : 'Reproduce el material del módulo', done: p.videoDone },
    { icon: ListChecks, title: 'Evaluación', detail: `${active.value.evaluation.questions} reactivos de opción múltiple`, done: !!p.completedAt },
    { icon: FileCheck2, title: 'Registro', detail: 'Tu participación queda guardada', done: !!p.completedAt },
  ];
});
const currentStep = computed(() => steps.value.findIndex((s) => !s.done));
</script>

<template>
  <div>
    <CourseHeader :course="course" />

    <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-14">
      <div class="grid grid-cols-[minmax(0,1fr)] gap-8" :class="single ? 'lg:grid-cols-[minmax(0,1fr)_400px]' : ''">
        <section>
          <p class="eyebrow">Módulos</p>
          <h2 class="mt-1 text-2xl font-bold text-ink-900">Avanza módulo por módulo</h2>
          <div class="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6" :class="single ? '' : 'sm:grid-cols-2 xl:grid-cols-3'">
            <ModuleCard v-for="m in course.modules" :key="m.id" :course="course" :module="m" />
          </div>
        </section>

        <!-- Ruta de acreditación del módulo activo -->
        <aside class="lg:pt-[52px]">
          <div class="card p-6">
            <p class="eyebrow">Tu ruta · Módulo {{ active.number }}</p>
            <ol class="mt-5">
              <li v-for="(s, i) in steps" :key="s.title" class="relative flex gap-4 pb-6 last:pb-0">
                <span v-if="i < steps.length - 1" class="absolute top-10 bottom-1 left-5 w-px" :class="s.done ? 'bg-gold-500' : 'bg-ink-200'" />
                <span
                  class="relative z-10 grid size-10 shrink-0 place-items-center rounded-full border-2 transition"
                  :class="
                    s.done
                      ? 'border-gold-500 bg-gold-500 text-white'
                      : i === currentStep
                        ? 'border-accent-600 bg-accent-50 text-accent-700 ring-4 ring-accent-100'
                        : 'border-ink-200 bg-white text-ink-400'
                  "
                >
                  <Check v-if="s.done" :size="18" :stroke-width="3" />
                  <component :is="s.icon" v-else :size="18" />
                </span>
                <div class="min-w-0 pt-1.5">
                  <p class="font-semibold" :class="s.done || i === currentStep ? 'text-ink-900' : 'text-ink-500'">{{ s.title }}</p>
                  <p class="truncate text-sm text-ink-500">{{ s.detail }}</p>
                </div>
              </li>
            </ol>
            <RouterLink v-if="!session.participant.value" :to="{ name: 'login' }" class="btn-dark mt-6 w-full">Ingresar para comenzar</RouterLink>
          </div>

          <div class="mt-4 flex gap-3 rounded-2xl border border-gold-300/60 bg-gold-100/60 p-4 text-sm leading-6 text-ink-700">
            <Lightbulb :size="18" class="mt-0.5 shrink-0 text-gold-700" />
            <p>Puedes pausar el video y volver más tarde desde esta misma pestaña: tu avance se conserva.</p>
          </div>
        </aside>
      </div>
    </div>
  </div>
</template>
