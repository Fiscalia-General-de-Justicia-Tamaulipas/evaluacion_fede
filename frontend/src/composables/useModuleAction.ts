import { computed, type Ref } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import type { Course, Module } from '../data/catalog';
import { moduleKey, useSession, type ModuleStatus } from '../lib/store';

/** Siguiente paso recomendado para un módulo según el avance del participante. */
export function useModuleAction(course: Ref<Course>, module: Ref<Module>) {
  const session = useSession();
  const key = computed(() => moduleKey(course.value.id, module.value.id));
  const status = computed<ModuleStatus>(() => session.status(key.value));
  const percent = computed(() => session.percent(key.value));

  const action = computed<{ label: string; to: RouteLocationRaw }>(() => {
    const params = { courseId: course.value.id, moduleId: module.value.id };
    switch (status.value) {
      case 'concluido':
        return { label: 'Ver registro', to: { name: 'result', params } };
      case 'evaluando':
        return { label: 'Continuar evaluación', to: { name: 'exam', params } };
      case 'listo-para-evaluar':
        return { label: 'Presentar evaluación', to: { name: 'exam', params } };
      case 'en-curso':
        return { label: 'Continuar video', to: { name: 'player', params } };
      default:
        return { label: 'Comenzar módulo', to: { name: 'player', params } };
    }
  });

  return { key, status, percent, action };
}
