import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: {
    allowedHosts: ['capacitacionelectoral.fgjtam.gob.mx'],
  },
  preview: {
    allowedHosts: ['capacitacionelectoral.fgjtam.gob.mx'],
  },
});
