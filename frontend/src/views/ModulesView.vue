<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { Check, FileCheck2, Lightbulb, ListChecks, MonitorPlay, UserRoundCheck } from '@lucide/vue';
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
    { icon: UserRoundCheck, title: 'Identificación', detail: loggedIn ? session.fullName.value : 'Registra tu nombre completo', done: loggedIn, color: 'bg-primary-500' },
    { icon: MonitorPlay, title: 'Video completo', detail: p.videoDone ? 'Visto hasta el final' : 'Reproduce el material del módulo', done: p.videoDone, color: 'bg-coral-500' },
    { icon: ListChecks, title: 'Evaluación', detail: `${active.value.evaluation.questions} reactivos de opción múltiple`, done: !!p.completedAt, color: 'bg-amber-400' },
    { icon: FileCheck2, title: 'Registro', detail: 'Tu participación queda guardada', done: !!p.completedAt, color: 'bg-sky-500' },
  ];
});
const currentStep = computed(() => steps.value.findIndex((s) => !s.done));
</script>

<template>
  <div>
    <CourseHeader :course="course" />

    <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16">
      <div class="grid grid-cols-[minmax(0,1fr)] gap-10" :class="single ? 'lg:grid-cols-[minmax(0,1fr)_380px]' : ''">
        <section>
          <p class="eyebrow"><span class="h-0.5 w-8 bg-primary-500" /> Módulos</p>
          <h2 class="mt-3 text-2xl font-extrabold sm:text-3xl">Avanza módulo por módulo</h2>
          <div class="mt-7 grid grid-cols-[minmax(0,1fr)] gap-7" :class="single ? '' : 'sm:grid-cols-2 xl:grid-cols-3'">
            <ModuleCard v-for="m in course.modules" :key="m.id" v-reveal :course="course" :module="m" />
          </div>
        </section>

        <aside :class="single ? 'lg:pt-[68px]' : ''">
          <div v-reveal="100" class="card p-6">
            <p class="text-xs font-extrabold tracking-wider text-coral-500 uppercase">Tu ruta · Módulo {{ active.number }}</p>
            <ol class="mt-6">
              <li v-for="(s, i) in steps" :key="s.title" class="relative flex gap-4 pb-7 last:pb-0">
                <span v-if="i < steps.length - 1" class="absolute top-12 bottom-1 left-[23px] w-0.5 rounded-full" :class="s.done ? 'bg-primary-300' : 'bg-navy-50'" />
                <span
                  class="relative z-10 grid size-12 shrink-0 place-items-center rounded-2xl transition"
                  :class="
                    s.done
                      ? 'bg-primary-500 text-white'
                      : i === currentStep
                        ? [s.color, 'text-white shadow-lg ring-4 ring-white', s.color === 'bg-amber-400' ? '!text-navy-950' : '']
                        : 'bg-sand text-navy-300'
                  "
                >
                  <Check v-if="s.done" :size="22" :stroke-width="3" />
                  <component :is="s.icon" v-else :size="22" />
                </span>
                <div class="min-w-0 pt-1">
                  <p class="font-extrabold" :class="s.done || i === currentStep ? 'text-navy-900' : 'text-navy-300'">{{ s.title }}</p>
                  <p class="truncate text-sm text-ink-500">{{ s.detail }}</p>
                  <span v-if="i === currentStep" class="chip mt-2 bg-coral-50 text-coral-600">Siguiente paso</span>
                </div>
              </li>
            </ol>
            <RouterLink v-if="!session.participant.value" :to="{ name: 'login' }" class="btn-primary mt-7 w-full">Ingresar para comenzar</RouterLink>
          </div>

          <div v-reveal="200" class="mt-5 flex gap-3 rounded-3xl bg-amber-100 p-5 text-sm leading-6 text-navy-800">
            <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-400 text-navy-950"><Lightbulb :size="20" /></span>
            <p><b>Consejo:</b> puedes pausar el video y volver más tarde desde esta pestaña; tu avance se conserva.</p>
          </div>
        </aside>
      </div>
    </div>
  </div>
</template>
