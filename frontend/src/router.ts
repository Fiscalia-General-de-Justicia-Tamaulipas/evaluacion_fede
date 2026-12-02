import { createRouter, createWebHistory } from 'vue-router';
import { findCourse, findModule } from './data/catalog';
import { moduleKey, useSession } from './lib/store';

declare module 'vue-router' {
  interface RouteMeta {
    title?: string;
    /** Requiere que el participante se haya identificado. */
    auth?: boolean;
    /** Oculta la navegación para que el participante se concentre (examen). */
    focus?: boolean;
  }
}

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  routes: [
    { path: '/', name: 'home', component: () => import('./views/HomeView.vue'), meta: { title: 'Inicio' } },
    { path: '/cursos', name: 'catalog', component: () => import('./views/CatalogView.vue'), meta: { title: 'Cursos' } },
    { path: '/ingresar', name: 'login', component: () => import('./views/LoginView.vue'), meta: { title: 'Ingresar' } },
    {
      path: '/curso/:courseId',
      name: 'course',
      component: () => import('./views/CourseView.vue'),
      meta: { title: 'Contenido temático' },
    },
    {
      path: '/curso/:courseId/modulos',
      name: 'modules',
      component: () => import('./views/ModulesView.vue'),
      meta: { title: 'Módulos' },
    },
    {
      path: '/curso/:courseId/modulo/:moduleId',
      name: 'player',
      component: () => import('./views/PlayerView.vue'),
      meta: { title: 'Video del módulo', auth: true },
    },
    {
      path: '/curso/:courseId/modulo/:moduleId/evaluacion',
      name: 'exam',
      component: () => import('./views/ExamView.vue'),
      meta: { title: 'Evaluación', auth: true, focus: true },
    },
    {
      path: '/curso/:courseId/modulo/:moduleId/constancia',
      name: 'result',
      component: () => import('./views/ResultView.vue'),
      meta: { title: 'Evaluación registrada', auth: true },
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});

router.beforeEach((to) => {
  const session = useSession();
  const courseId = to.params.courseId as string | undefined;
  const moduleId = to.params.moduleId as string | undefined;

  if (courseId) {
    const course = findCourse(courseId);
    if (!course) return { name: 'home' };
    if (moduleId && !findModule(course, moduleId)) return { name: 'modules', params: { courseId } };
  }

  if (to.meta.auth && !session.participant.value) {
    return { name: 'login', query: { next: to.fullPath } };
  }

  if (courseId && moduleId) {
    const p = session.peek(moduleKey(courseId, moduleId));
    if (to.name === 'exam' && !p.videoDone) return { name: 'player', params: { courseId, moduleId } };
    if (to.name === 'exam' && p.completedAt) return { name: 'result', params: { courseId, moduleId } };
    if (to.name === 'result' && !p.completedAt) return { name: 'player', params: { courseId, moduleId } };
  }
});

router.afterEach((to) => {
  document.title = `${to.meta.title ? `${to.meta.title} · ` : ''}Capacitación FEDE Tamaulipas`;
});

export default router;
