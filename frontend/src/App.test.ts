import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import App from './App.vue';
import { useAuth } from './services/auth';

vi.mock('./views/auth/LoginView.vue', () => ({
  default: {
    props: ['notice'],
    emits: ['go-register', 'go-forgot'],
    template: '<div data-testid="login"><span>{{ notice }}</span><button @click="$emit(\'go-register\')">Registrarse</button></div>',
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
  default: { template: '<div data-testid="courses" />' },
}));

vi.mock('./views/exams/ExamFlowView.vue', () => ({
  default: { template: '<div />' },
}));

vi.mock('./views/modules/ModulePanelView.vue', () => ({
  default: { template: '<div />' },
}));

vi.mock('./views/exams/ExamModuleView.vue', () => ({
  default: { template: '<div />' },
}));

vi.mock('./views/admin/AdminPanelView.vue', () => ({
  default: { template: '<div data-testid="admin-panel" />' },
}));

describe('App', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  const mountedApps: { unmount: () => void }[] = [];

  beforeEach(() => {
    mountedApps.length = 0;
    localStorage.clear();
    sessionStorage.clear();
    fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) =>
      String(input).endsWith('/api/admin/access')
        ? Promise.resolve(new Response(JSON.stringify({ detail: 'Se requiere una cuenta de administrador.' }), { status: 403 }))
        : Promise.resolve(new Response('{}', { status: 200 })),
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(async () => {
    mountedApps.forEach(wrapper => wrapper.unmount());
    await useAuth().logout();
    localStorage.clear();
    sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it('limpia el aviso de registro al cerrar sesión', async () => {
    const wrapper = mount(App);
    mountedApps.push(wrapper);
    await wrapper.find('[data-testid="login"] button').trigger('click');
    await wrapper.find('[data-testid="register"] button').trigger('click');
    expect(wrapper.find('[data-testid="login"]').text()).toContain(
      'Tu registro se completó. Ahora puedes iniciar sesión.',
    );

    const user = {
      id: 1,
      first_name: 'Ana',
      paternal_surname: 'López',
      maternal_surname: 'Ruiz',
      email: 'ana@example.org',
      curp: 'ABCD1234EFGH5678IJ',
      role: 'admin',
    };
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      access_token: 'test-token',
      user,
    }), { status: 200 }));
    await useAuth().login(user.email, 'secret');
    await flushPromises();
    await nextTick();
    expect(wrapper.find('[data-testid="courses"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="admin-panel"]').exists()).toBe(false);

    await useAuth().logout();
    await flushPromises();
    await nextTick();
    expect(wrapper.find('[data-testid="login"]').text()).not.toContain(
      'Tu registro se completó. Ahora puedes iniciar sesión.',
    );
  });

  it('muestra el panel solo cuando el backend confirma el acceso administrativo', async () => {
    const wrapper = mount(App);
    mountedApps.push(wrapper);
    const admin = {
      id: 2,
      first_name: 'Ada',
      paternal_surname: 'Lovelace',
      maternal_surname: 'Byron',
      email: 'admin@example.org',
      curp: 'ABCD1234EFGH5678IJ',
      role: 'user',
      is_active: true,
    };
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({
        access_token: 'admin-token',
        user: admin,
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ is_admin: true }), { status: 200 }));

    await useAuth().login(admin.email, 'secret');
    await flushPromises();
    await nextTick();

    expect(wrapper.find('[data-testid="admin-panel"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="courses"]').exists()).toBe(false);
  });
});
