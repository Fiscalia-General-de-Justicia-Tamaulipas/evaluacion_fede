/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base de la API, incluyendo el prefijo /api. Ej.: http://localhost:8004/api */
  readonly VITE_API_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module 'vue' {
  interface ComponentCustomProperties {
    vReveal: import('vue').Directive<HTMLElement, number | undefined>;
  }
}

export {};
