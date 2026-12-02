<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { Check } from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { moduleKey, useSession } from '../lib/store';
import { roman } from '../lib/topics';
import CourseHeader from '../components/CourseHeader.vue';
import ModuleCard from '../components/ModuleCard.vue';
import SectionHead from '../components/SectionHead.vue';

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
    { title: 'Identificación', detail: loggedIn ? session.fullName.value : 'Registro del nombre completo', done: loggedIn },
    { title: 'Material audiovisual', detail: p.videoDone ? 'Reproducción íntegra registrada' : 'Reproducción íntegra del video', done: p.videoDone },
    { title: 'Evaluación', detail: `${active.value.evaluation.questions} reactivos de opción múltiple`, done: !!p.completedAt },
    { title: 'Registro', detail: 'Asiento de la participación', done: !!p.completedAt },
  ];
});
const currentStep = computed(() => steps.value.findIndex((s) => !s.done));
</script>

<template>
  <div>
    <CourseHeader :course="course" />

    <div class="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-20">
      <SectionHead number="01" label="Módulos del curso" />
      <div class="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10" :class="single ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : ''">
        <div class="grid grid-cols-[minmax(0,1fr)] gap-6" :class="single ? '' : 'sm:grid-cols-2 xl:grid-cols-3'">
          <ModuleCard v-for="m in course.modules" :key="m.id" v-reveal :course="course" :module="m" />
        </div>

        <aside>
          <div v-reveal="80" class="card">
            <div class="border-b border-ink-200 bg-ink-900 px-6 py-4">
              <p class="kicker !text-white/85">Ruta de acreditación · Módulo {{ roman(active.number) }}</p>
            </div>
            <ol class="p-6">
              <li v-for="(s, i) in steps" :key="s.title" class="relative flex gap-4 pb-6 last:pb-0">
                <span v-if="i < steps.length - 1" class="absolute top-9 bottom-0 left-[15px] w-px" :class="s.done ? 'bg-ink-900' : 'bg-ink-200'" />
                <span
                  class="relative z-10 grid size-8 shrink-0 place-items-center border text-xs font-semibold"
                  :class="s.done ? 'border-ink-900 bg-ink-900 text-white' : i === currentStep ? 'border-ink-900 bg-white text-ink-900 ring-4 ring-ink-100' : 'border-ink-200 bg-white text-ink-500'"
                >
                  <Check v-if="s.done" :size="15" :stroke-width="2.5" />
                  <template v-else>{{ i + 1 }}</template>
                </span>
                <div class="min-w-0 pt-1">
                  <p class="font-semibold" :class="s.done || i === currentStep ? 'text-ink-950' : 'text-ink-500'">{{ s.title }}</p>
                  <p class="truncate text-sm text-ink-500">{{ s.detail }}</p>
                </div>
              </li>
            </ol>
            <div v-if="!session.participant.value" class="border-t border-ink-200 p-6">
              <RouterLink :to="{ name: 'login' }" class="btn-primary w-full">Ingresar para comenzar</RouterLink>
            </div>
          </div>
          <p class="mt-5 border-l-2 border-ink-900 pl-4 text-sm leading-6 text-ink-600">
            El video puede pausarse y retomarse desde esta misma pestaña del navegador; el avance se conserva.
          </p>
        </aside>
      </div>
    </div>
  </div>
</template>
