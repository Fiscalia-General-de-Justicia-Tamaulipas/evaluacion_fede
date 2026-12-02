import { computed, type Ref } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import type { Course, Module } from '../data/catalog';
import { useAuth } from '../lib/auth';
import { stateOf, useProgress } from '../lib/progress';
import { roman } from '../lib/topics';

/** Estado de un módulo (según el backend) y la acción principal que corresponde. */
export function useModuleAction(course: Ref<Course>, module: Ref<Module>) {
  const { isAuthenticated } = useAuth();
  const { statusOf } = useProgress();

  const status = computed(() => statusOf(module.value.apiId));
  const state = computed(() => stateOf(status.value, isAuthenticated.value));

  const action = computed<{ label: string; to: RouteLocationRaw | null }>(() => {
    const params = { courseId: course.value.id, moduleId: module.value.id };
    switch (state.value) {
      case 'bloqueado':
        return { label: `Acredite primero el Módulo ${roman(module.value.number - 1)}`, to: null };
      case 'acreditado':
      case 'agotado':
        return { label: 'Ver resultado', to: { name: 'result', params } };
      case 'en-curso':
        return { label: 'Continuar módulo', to: { name: 'player', params } };
      default:
        return { label: (status.value?.attempts ?? 0) > 0 ? 'Nuevo intento' : 'Comenzar módulo', to: { name: 'player', params } };
    }
  });

  return { status, state, action };
}
