import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import App from './App.vue';
import { useAuth } from './services/auth';

vi.mock('./views/auth/LoginView.vue', () => ({
  default: {
    props: ['notice'],
    emits: ['success', 'go-register', 'go-forgot'],
    template: '<div data-testid="login"><span>{{ notice }}</span><button @click="$emit(\'success\')">Iniciar sesión</button><button @click="$emit(\'go-register\')">Registrarse</button></div>',
  },
}));

vi.mock('./views/auth/RegisterView.vue', () => ({
  default: {
    emits: ['success', 'go-login'],
    template: '<div data-testid="register"><button @click="$emit(\'success\')">Registro exitoso</button></div>',
  },
}));

vi.mock('./views/auth/PasswordRecoveryView.vue', () => ({
  default: { template: '<div />' },
}));

vi.mock('./views/courses/CourseCatalogView.vue', () => ({
  default: { emits: ['select-course'], template: '<div data-testid="courses"><button @click="$emit(\'select-course\')">Inscribirse</button></div>' },
}));

vi.mock('./views/exams/ExamFlowView.vue', () => ({
  default: { template: '<div />' },
}));

vi.mock('./views/modules/ModulePanelView.vue', () => ({
  default: { emits: ['back-courses'], template: '<div data-testid="modules"><button @click="$emit(\'back-courses\')">Cursos disponibles</button></div>' },
}));

vi.mock('./views/exams/ExamModuleView.vue', () => ({
  default: { template: '<div />' },
}));

describe('App', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(async () => {
    await useAuth().logout();
    localStorage.clear();
    sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it('muestra el catálogo primero, abre módulos al autenticarse y vuelve al catálogo con la sesión activa', async () => {
    const wrapper = mount(App);
    expect(wrapper.find('[data-testid="courses"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="login"]').exists()).toBe(false);
    await wrapper.find('[data-testid="courses"] button').trigger('click');
    expect(wrapper.find('[data-testid="login"]').exists()).toBe(true);

    const user = {
      id: 1,
      first_name: 'Ana',
      paternal_surname: 'López',
      maternal_surname: 'Ruiz',
      email: 'ana@example.org',
      curp: 'ABCD1234EFGH5678IJ',
    };
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      access_token: 'test-token',
      user,
    }), { status: 200 }));
    await useAuth().login(user.email, 'secret');
    await flushPromises();
    await nextTick();
    await wrapper.find('[data-testid="login"] button').trigger('click');
    await nextTick();
    expect(wrapper.find('[data-testid="modules"]').exists()).toBe(true);

    await wrapper.find('[data-testid="modules"] button').trigger('click');
    await nextTick();
    expect(wrapper.find('[data-testid="courses"]').exists()).toBe(true);
    expect(useAuth().isAuthenticated.value).toBe(true);

    await useAuth().logout();
    await flushPromises();
    await nextTick();
    expect(wrapper.find('[data-testid="courses"]').exists()).toBe(true);
  });
});
