import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { computed } from 'vue';
import CourseCatalogView from './CourseCatalogView.vue';

const { apiFetch, authState } = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  authState: { value: false },
}));

vi.mock('../../services/auth', () => ({
  useAuth: () => ({
    apiFetch,
    fullName: 'Participante de prueba',
    isAuthenticated: computed(() => authState.value),
    logout: vi.fn(),
  }),
}));

describe('CourseCatalogView', () => {
  let showModalDescriptor: PropertyDescriptor | undefined;
  let closeDescriptor: PropertyDescriptor | undefined;

  beforeEach(() => {
    authState.value = false;
    showModalDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'showModal');
    closeDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'close');
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.removeAttribute('open');
        this.dispatchEvent(new Event('close'));
      },
    });
  });

  afterEach(() => {
    if (showModalDescriptor) Object.defineProperty(HTMLDialogElement.prototype, 'showModal', showModalDescriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
    if (closeDescriptor) Object.defineProperty(HTMLDialogElement.prototype, 'close', closeDescriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
  });

  it('abre el plan de estudio desde la tarjeta y permite cerrarlo', async () => {
    const wrapper = mount(CourseCatalogView, {
      attachTo: document.body,
      global: { stubs: { InstitutionalHeader: true, BaseAlert: true } },
    });
    await flushPromises();

    expect(apiFetch).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Explora los cursos disponibles.');
    expect(wrapper.text()).toContain('Inicia sesión para consultar tu avance');
    expect(wrapper.text()).toContain('Inscribirse');
    expect(wrapper.find('[role="progressbar"]').exists()).toBe(false);

    await wrapper.get('button').trigger('click');
    await flushPromises();

    const dialog = document.body.querySelector('dialog');
    expect(dialog?.open).toBe(true);
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.textContent).toContain('Generalidades del Derecho Electoral');
    expect(dialog?.textContent).toContain('1. Introducción');
    expect(dialog?.textContent).toContain('Mecanismos de protección de la democracia en México.');
    expect(dialog?.textContent).toContain('10 temas');
    expect(dialog?.textContent).toContain('Cultura de la Prevención');
    expect(dialog?.textContent).toContain('Reflexionar sobre la importancia del contacto directo con la ciudadanía');

    await wrapper.get('button[aria-label="Cerrar plan de estudio"]').trigger('click');
    await flushPromises();
    expect(document.body.querySelector('dialog')).toBeNull();

    wrapper.unmount();
  });

  it('muestra Entrar al usuario autenticado', async () => {
    authState.value = true;
    apiFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ modules: [] }),
    });

    const wrapper = mount(CourseCatalogView, {
      global: { stubs: { InstitutionalHeader: true, BaseAlert: true } },
    });
    await flushPromises();

    expect(wrapper.text()).toContain('Entrar');
    expect(wrapper.text()).not.toContain('Inscribirse');
    expect(apiFetch).toHaveBeenCalledWith('/api/modules/status');

    wrapper.unmount();
  });
});
