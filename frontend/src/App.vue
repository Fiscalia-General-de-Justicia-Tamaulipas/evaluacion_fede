<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import AppHeader from './components/AppHeader.vue';
import AppFooter from './components/AppFooter.vue';
import MobileTabBar from './components/MobileTabBar.vue';

const route = useRoute();
const focus = computed(() => !!route.meta.focus);
const accessGranted = ref(sessionStorage.getItem('temporary-site-access') === 'granted');
const modalOpen = ref(false);
const password = ref('');
const passwordError = ref('');
const TEMPORARY_PASSWORD = 'fede2026';

function unlockSite() {
  if (password.value !== TEMPORARY_PASSWORD) {
    passwordError.value = 'La contraseña no es correcta.';
    return;
  }
  sessionStorage.setItem('temporary-site-access', 'granted');
  accessGranted.value = true;
  modalOpen.value = false;
  password.value = '';
  passwordError.value = '';
}
</script>

<template>
  <div v-if="!accessGranted" class="relative flex min-h-dvh items-center justify-center overflow-hidden bg-ink-900 px-6 text-white">
    <div aria-hidden="true" class="absolute inset-0 bg-facets"></div>
    <div aria-hidden="true" class="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(255,255,255,0.08),_transparent_55%)]"></div>
    <section class="relative z-10 w-full max-w-3xl text-center">
      <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="mx-auto mb-10 h-20 w-auto object-contain" />
      <p class="mb-4 text-sm font-semibold uppercase tracking-[0.3em] text-white/70">Capacitación FEDE Tamaulipas</p>
      <h1 class="font-serif text-6xl font-semibold tracking-tight !text-white sm:text-8xl">Proximamente</h1>
      <p class="mx-auto mt-6 max-w-xl text-lg leading-8 text-white/80">Estamos preparando este espacio para ti.</p>
      <button type="button" @click="modalOpen = true" class="mt-10 rounded-[3px] bg-white px-7 py-3.5 text-base font-semibold text-ink-950 shadow-lg transition hover:bg-ink-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
        Ingresar al sitio
      </button>
    </section>

    <div v-if="modalOpen" class="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/75 px-5 backdrop-blur-sm" @click.self="modalOpen = false">
      <section role="dialog" aria-modal="true" aria-labelledby="access-title" class="w-full max-w-md rounded-2xl bg-white p-7 text-slate-900 shadow-2xl">
        <h2 id="access-title" class="font-serif text-2xl font-semibold">Ingresar al sitio</h2>
        <p class="mt-2 text-sm text-slate-600">Ingresa la contraseña para continuar.</p>
        <form class="mt-6" @submit.prevent="unlockSite">
          <label for="site-password" class="mb-2 block text-sm font-medium">Contraseña</label>
          <input id="site-password" v-model="password" type="password" autocomplete="current-password" required autofocus class="w-full rounded-[3px] border border-ink-200 px-3 py-2.5 outline-none focus:border-ink-900 focus:ring-2 focus:ring-ink-200" />
          <p v-if="passwordError" role="alert" class="mt-2 text-sm text-red-700">{{ passwordError }}</p>
          <div class="mt-6 flex justify-end gap-3">
            <button type="button" @click="modalOpen = false; passwordError = ''" class="rounded-[3px] px-4 py-2.5 text-sm font-semibold text-ink-700 hover:bg-ink-50">Cancelar</button>
            <button type="submit" class="rounded-[3px] bg-ink-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ink-950">Continuar</button>
          </div>
        </form>
      </section>
    </div>
  </div>

  <div v-else class="flex min-h-dvh flex-col">
    <a href="#contenido" class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">
      Saltar al contenido
    </a>
    <AppHeader :focus="focus" />
    <main id="contenido" class="flex-1">
      <RouterView v-slot="{ Component }">
        <Transition name="page" mode="out-in">
          <component :is="Component" :key="route.path" />
        </Transition>
      </RouterView>
    </main>
    <AppFooter v-if="!focus" class="mb-[68px] md:mb-0" />
    <MobileTabBar v-if="!focus" />
  </div>
</template>
