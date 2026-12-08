import { createRouter, createWebHistory } from 'vue-router';
import { findCourse, findModule } from './data/catalog';
import { useAuth } from './lib/auth';
import { setUnauthorizedHandler } from './lib/api';
import { useProgress } from './lib/progress';
import { useAdminAccess } from './lib/adminAccess';

declare module 'vue-router' {
  interface RouteMeta {
    title?: string;
    /** Requiere sesión iniciada. */
    auth?: boolean;
    /** Requiere acceso administrativo confirmado por el backend. */
    admin?: boolean;
    /** Oculta la navegación para que el participante se concentre (examen y encuesta). */
    focus?: boolean;
  }
}

const moduleRoute = '/curso/:courseId/modulo/:moduleId';

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: (to, _from, saved) => saved ?? (to.hash ? { el: to.hash, top: 96 } : { top: 0 }),
  routes: [
    { path: '/', name: 'home', component: () => import('./views/HomeView.vue'), meta: { title: 'Inicio' } },
    { path: '/cursos', name: 'catalog', component: () => import('./views/CatalogView.vue'), meta: { title: 'Cursos' } },
    { path: '/ingresar', name: 'login', component: () => import('./views/LoginView.vue'), meta: { title: 'Iniciar sesión' } },
    { path: '/registro', name: 'register', component: () => import('./views/RegisterView.vue'), meta: { title: 'Crear cuenta' } },
    { path: '/recuperar', name: 'recovery', component: () => import('./views/RecoveryView.vue'), meta: { title: 'Recuperar contraseña' } },
    { path: '/admin', name: 'admin', component: () => import('./views/AdminView.vue'), meta: { title: 'Administración', auth: true, admin: true } },
    { path: '/verificar/:folio', name: 'verify', component: () => import('./views/VerifyView.vue'), meta: { title: 'Verificación de constancia' } },
    { path: '/curso/:courseId', name: 'course', component: () => import('./views/CourseView.vue'), meta: { title: 'Contenido temático' } },
    { path: '/curso/:courseId/modulos', name: 'modules', component: () => import('./views/ModulesView.vue'), meta: { title: 'Módulos' } },
    {
      path: '/curso/:courseId/encuesta',
      name: 'survey',
      component: () => import('./views/SurveyView.vue'),
      meta: { title: 'Encuesta de satisfacción', auth: true, focus: true },
    },
    { path: moduleRoute, name: 'player', component: () => import('./views/PlayerView.vue'), meta: { title: 'Video del módulo', auth: true } },
    {
      path: `${moduleRoute}/evaluacion`,
      name: 'exam',
      component: () => import('./views/ExamView.vue'),
      meta: { title: 'Evaluación', auth: true, focus: true },
    },
    { path: `${moduleRoute}/resultado`, name: 'result', component: () => import('./views/ResultView.vue'), meta: { title: 'Resultado', auth: true } },
    // Enlace anterior del comprobante.
    { path: `${moduleRoute}/constancia`, redirect: (to) => ({ name: 'result', params: to.params }) },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});

router.beforeEach(async (to) => {
  // El correo de recuperación del backend enlaza a «/?reset_token=…».
  const resetToken = to.query.reset_token;
  if (typeof resetToken === 'string' && to.name !== 'recovery') return { name: 'recovery', query: { reset_token: resetToken } };

  const courseId = to.params.courseId as string | undefined;
  const moduleId = to.params.moduleId as string | undefined;
  if (courseId) {
    const course = findCourse(courseId);
    if (!course) return { name: 'home' };
    if (moduleId && !findModule(course, moduleId)) return { name: 'modules', params: { courseId } };
  }

  if (to.meta.auth && !useAuth().isAuthenticated.value) return { name: 'login', query: { next: to.fullPath } };
  if (to.meta.admin && !(await useAdminAccess().check())) return { name: 'home' };
});

router.afterEach((to) => {
  document.title = `${to.meta.title ? `${to.meta.title} · ` : ''}Capacitación FEDE Tamaulipas`;
  // El avance lo calcula el backend: se actualiza en cada cambio de pantalla.
  void useProgress().refresh();
});

// Sesión vencida o cerrada en otro lugar: volver a iniciar sesión.
setUnauthorizedHandler(() => {
  const current = router.currentRoute.value;
  if (current.name !== 'login') void router.push({ name: 'login', query: { next: current.fullPath, aviso: 'sesion' } });
});

export default router;
