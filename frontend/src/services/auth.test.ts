import { beforeEach, describe, expect, it, vi } from 'vitest';
import { extractErrorMessage, useAuth } from './auth';

describe('auth service', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    useAuth().logout();
  });

  it('traduce detail de API y validación de FastAPI', () => {
    expect(extractErrorMessage({ detail: 'Credenciales inválidas' }, 'Error')).toBe('Credenciales inválidas');
    expect(extractErrorMessage({ detail: [{ msg: 'Campo requerido' }] }, 'Error')).toBe('Campo requerido');
    expect(extractErrorMessage({}, 'Intenta más tarde')).toBe('Intenta más tarde');
  });

  it('solo inicia sesión después de verificar el correo', async () => {
    const user = {
      id: 8,
      first_name: 'Ana',
      paternal_surname: 'López',
      maternal_surname: 'Ríos',
      email: 'ana@example.org',
    };
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({
        message: 'Te enviamos un código.',
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        access_token: 'verified-token',
        user,
      }), { status: 200 }));
    const auth = useAuth();

    await auth.register({
      first_name: user.first_name,
      paternal_surname: user.paternal_surname,
      maternal_surname: user.maternal_surname,
      email: user.email,
      password: 'Password123',
      curp: 'ABCD1234EFGH5678IJ',
      state_id: 1,
      municipality_id: 1,
    });

    expect(auth.isAuthenticated.value).toBe(false);
    expect(sessionStorage.getItem('fede_exam_token')).toBeNull();
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/auth\/register$/);

    await auth.verifyEmail(user.email, '001234');

    expect(auth.isAuthenticated.value).toBe(true);
    expect(sessionStorage.getItem('fede_exam_token')).toBe('verified-token');
    expect(String(fetchMock.mock.calls[1][0])).toMatch(/\/api\/auth\/verify-email$/);
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      email: user.email,
      code: '001234',
    });
  });

  it('persiste sesión válida y envía bearer al API; limpia la sesión en 401', async () => {
    const user = {
      id: 5,
      first_name: 'Ana',
      paternal_surname: 'López',
      maternal_surname: 'Ruiz',
      email: 'ana@example.org',
      curp: 'X',
      role: 'admin' as const,
      is_active: true,
    };
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'token-123', user }), { status: 200 }))
      .mockResolvedValueOnce(new Response('{}', { status: 200 }))
      .mockResolvedValueOnce(new Response('{}', { status: 401 }));
    const auth = useAuth();
    await auth.login(user.email, 'secret');
    expect(auth.isAuthenticated.value).toBe(true);
    expect(sessionStorage.getItem('fede_exam_token')).toBe('token-123');
    expect(localStorage.getItem('fede_exam_token')).toBeNull();
    expect(JSON.parse(sessionStorage.getItem('fede_exam_user') || '{}')).not.toHaveProperty('curp');
    expect(JSON.parse(sessionStorage.getItem('fede_exam_user') || '{}')).not.toHaveProperty('email');
    expect(JSON.parse(sessionStorage.getItem('fede_exam_user') || '{}')).toMatchObject({
      role: 'admin',
      is_active: true,
    });
    await auth.apiFetch('/api/modules/status');
    expect(fetchMock.mock.calls[1][1]?.headers).toMatchObject({ Authorization: 'Bearer token-123' });
    await auth.apiFetch('/api/modules/status');
    expect(auth.isAuthenticated.value).toBe(false);
  });
});
