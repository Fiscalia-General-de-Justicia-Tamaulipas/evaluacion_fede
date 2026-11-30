import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';

const { apiFetchMock, logoutMock, generateCertificateMock } = vi.hoisted(() => ({
  apiFetchMock: vi.fn(),
  logoutMock: vi.fn(),
  generateCertificateMock: vi.fn(),
}));

vi.mock('../../services/auth', () => ({
  useAuth: () => ({
    apiFetch: apiFetchMock,
    logout: logoutMock,
    fullName: 'Ada Lovelace Byron',
  }),
}));

vi.mock('../../services/certificate', () => ({
  generateCourseCertificate: generateCertificateMock,
}));

import AdminPanelView from './AdminPanelView.vue';

const stats = {
  kpis: {
    users: 12,
    active_users: 10,
    active_admins: 2,
    evaluations: 8,
    completed_evaluations: 6,
    certificates: 2,
  },
  outcomes: { passed: 4, not_passed: 2 },
  modules: [{
    module_id: 1,
    name: 'Módulo 1',
    started: 4,
    completed: 3,
    passed: 2,
    average_score: 75,
  }],
  completion_trend: [{ date: '2026-11-01', completed: 2 }],
  sector_distribution: [{ name: 'Público en General', users: 5 }],
  interpretation: {
    modules: 'Las barras comparan actividad por módulo.',
    trend: 'La línea muestra evaluaciones por día.',
    sectors: 'La distribución compara participantes por sector.',
  },
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('AdminPanelView', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('presenta indicadores, gráficas y su interpretación con datos del backend', async () => {
    apiFetchMock.mockImplementation((path: string) => Promise.resolve(
      path === '/api/admin/stats'
        ? jsonResponse(stats)
        : jsonResponse({ users: [], total: 0 }),
    ));

    const wrapper = mount(AdminPanelView);
    await flushPromises();

    expect(wrapper.text()).toContain('Cuentas registradas');
    expect(wrapper.text()).toContain('Las barras comparan actividad por módulo.');
    expect(wrapper.text()).toContain('La línea muestra evaluaciones por día.');
    expect(wrapper.text()).toContain('La distribución compara participantes por sector.');
    expect(wrapper.find('[aria-label="Gráfica de línea de evaluaciones finalizadas por día"]').exists()).toBe(true);
  });

  it('expone explícitamente la denegación del backend', async () => {
    apiFetchMock.mockResolvedValue(jsonResponse({ detail: 'Se requiere una cuenta de administrador.' }, 403));

    const wrapper = mount(AdminPanelView);
    await flushPromises();

    expect(wrapper.text()).toContain('Se requiere una cuenta de administrador.');
    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
  });

  it('reutiliza el generador institucional al reemitir y descargar una constancia', async () => {
    const user = {
      id: 8,
      first_name: 'Ada',
      paternal_surname: 'Lovelace',
      maternal_surname: 'Byron',
      full_name: 'Ada Lovelace Byron',
      email: 'ada@example.org',
      role: 'user' as const,
      is_active: true,
      created_at: '2026-11-01T10:00:00',
      occupation: null,
      sector: null,
      municipality: null,
    };
    const certificate = {
      folio: 'FEDE-2026-NEW',
      user_name: 'Ada Lovelace Byron',
      course_name: 'Curso FEDE',
      issued_at: '2026-11-27T10:00:00',
    };
    apiFetchMock.mockImplementation((path: string) => Promise.resolve(
      path === '/api/admin/stats'
        ? jsonResponse(stats)
        : path.includes('/certificate/reissue')
          ? jsonResponse(certificate)
          : path.startsWith('/api/admin/audit-logs')
            ? jsonResponse({ logs: [], total: 0 })
            : jsonResponse({ users: [user], total: 1 }),
    ));
    generateCertificateMock.mockResolvedValue(undefined);

    const wrapper = mount(AdminPanelView);
    await flushPromises();
    await wrapper.findAll('button').find(button => button.text().includes('Cuentas'))!.trigger('click');
    await wrapper.findAll('button').find(button => button.text() === 'Administrar')!.trigger('click');

    const certificateForm = wrapper.findAll('form')
      .find(form => form.text().includes('Reemitir constancia del curso'));
    expect(certificateForm).toBeDefined();
    await certificateForm!.find('input').setValue('Reemisión solicitada');
    await certificateForm!.trigger('submit');
    await flushPromises();

    expect(generateCertificateMock).toHaveBeenCalledWith(certificate);
    expect(wrapper.text()).toContain('Constancia reemitida. Folio vigente: FEDE-2026-NEW.');
  });
});
