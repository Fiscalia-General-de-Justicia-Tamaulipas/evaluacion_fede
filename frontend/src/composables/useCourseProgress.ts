import { computed, type Ref } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import { catalog, type Course } from '../data/catalog';
import { moduleKey, useSession } from '../lib/store';

/** Avance agregado del curso y el siguiente paso para continuarlo. */
export function useCourseProgress(course: Ref<Course>) {
  const session = useSession();

  const percent = computed(() => {
    const mods = course.value.modules;
    if (!mods.length) return 0;
    return Math.round(mods.reduce((t, m) => t + session.percent(moduleKey(course.value.id, m.id)), 0) / mods.length);
  });

  const completed = computed(
    () => course.value.modules.filter((m) => session.status(moduleKey(course.value.id, m.id)) === 'concluido').length,
  );

  const started = computed(() => course.value.modules.some((m) => session.status(moduleKey(course.value.id, m.id)) !== 'nuevo'));

  const next = computed<{ label: string; to: RouteLocationRaw }>(() => {
    const pending = course.value.modules.find((m) => session.status(moduleKey(course.value.id, m.id)) !== 'concluido');
    if (!pending) return { label: 'Ver módulos', to: { name: 'modules', params: { courseId: course.value.id } } };
    const params = { courseId: course.value.id, moduleId: pending.id };
    const status = session.status(moduleKey(course.value.id, pending.id));
    if (status === 'listo-para-evaluar' || status === 'evaluando') return { label: 'Ir a la evaluación', to: { name: 'exam', params } };
    return { label: started.value ? 'Continuar curso' : 'Comenzar curso', to: { name: 'player', params } };
  });

  return { percent, completed, started, next };
}

/** Primer curso iniciado y sin concluir: sirve para «continuar donde te quedaste». */
export function useActiveCourse() {
  const session = useSession();
  return computed(() =>
    catalog.find((c) => {
      const statuses = c.modules.map((m) => session.status(moduleKey(c.id, m.id)));
      return statuses.some((s) => s !== 'nuevo') && statuses.some((s) => s !== 'concluido');
    }),
  );
}
