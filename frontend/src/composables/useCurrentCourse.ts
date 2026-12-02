import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { catalog, findCourse, findModule } from '../data/catalog';

/** Curso y módulo de la ruta actual; si no hay curso en la ruta, el primero del catálogo. */
export function useCurrentCourse() {
  const route = useRoute();
  const course = computed(() => findCourse(String(route.params.courseId ?? '')) ?? catalog[0]);
  const module = computed(() => {
    const id = route.params.moduleId;
    return id ? findModule(course.value, String(id)) : undefined;
  });
  return { course, module };
}
