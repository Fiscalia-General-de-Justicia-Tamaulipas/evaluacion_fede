import type { Directive } from 'vue';

/**
 * v-reveal: aparece con una animación suave al entrar en pantalla.
 * Valor opcional: retraso en ms (v-reveal="150").
 */
let observer: IntersectionObserver | null = null;

function getObserver() {
  if (!observer && typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            observer!.unobserve(e.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
  }
  return observer;
}

export const reveal: Directive<HTMLElement, number | undefined> = {
  mounted(el, { value }) {
    el.classList.add('reveal');
    if (value) el.style.setProperty('--reveal-delay', `${value}ms`);
    const o = getObserver();
    if (o) o.observe(el);
    else el.classList.add('is-visible');
  },
  unmounted(el) {
    observer?.unobserve(el);
  },
};
