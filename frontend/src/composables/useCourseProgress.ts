import { computed, watch, type Ref } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import { catalog, type Course } from '../data/catalog';
import { useAuth } from '../lib/auth';
import { stateOf, useProgress } from '../lib/progress';
import { useSurvey } from '../lib/survey';

/** Avance del curso según el backend y el siguiente paso para continuarlo. */
export function useCourseProgress(course: Ref<Course>) {
  const { isAuthenticated } = useAuth();
  const { statusOf } = useProgress();

  const completed = computed(() => course.value.modules.filter((m) => statusOf(m.apiId)?.passed).length);
  const percent = computed(() => (course.value.modules.length ? Math.round((completed.value / course.value.modules.length) * 100) : 0));
  const finished = computed(() => completed.value === course.value.modules.length);
  const started = computed(
    () =>
      isAuthenticated.value &&
      course.value.modules.some((m) => {
        const s = statusOf(m.apiId);
        return !!s && (s.passed || s.in_progress || s.attempts > 0);
      }),
  );

  // Con el curso acreditado, la encuesta de satisfacción va antes de la constancia.
  const survey = useSurvey(() => course.value.id);
  watch(
    () => isAuthenticated.value && finished.value,
    (done) => {
      if (done) void survey.load().catch(() => undefined);
    },
    { immediate: true },
  );

  const next = computed<{ label: string; to: RouteLocationRaw }>(() => {
    const c = course.value;
    const pending = c.modules.find((m) => !statusOf(m.apiId)?.passed) ?? c.modules[0];
    const params = { courseId: c.id, moduleId: pending.id };
    if (isAuthenticated.value && finished.value) {
      return survey.completed.value
        ? { label: 'Obtener constancia', to: { name: 'modules', params: { courseId: c.id }, hash: '#constancia' } }
        : { label: 'Responder encuesta', to: { name: 'survey', params: { courseId: c.id } } };
    }
    const state = stateOf(statusOf(pending.apiId), isAuthenticated.value);
    if (state === 'agotado') return { label: 'Ver resultado', to: { name: 'result', params } };
    return { label: started.value ? 'Continuar curso' : 'Comenzar curso', to: { name: 'player', params } };
  });

  return { percent, completed, finished, started, next };
}

/** Primer curso iniciado y sin concluir: sirve para «continuar donde se quedó». */
export function useActiveCourse() {
  const { isAuthenticated } = useAuth();
  const { statusOf } = useProgress();
  return computed(() =>
    isAuthenticated.value
      ? catalog.find((c) => {
          const s = c.modules.map((m) => statusOf(m.apiId));
          return s.some((x) => x && (x.passed || x.in_progress || x.attempts > 0)) && s.some((x) => !x?.passed);
        })
      : undefined,
  );
}
