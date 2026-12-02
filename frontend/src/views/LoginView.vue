<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { ArrowRight, Eye, EyeOff, LoaderCircle, LogOut } from '@lucide/vue';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useAdminAccess } from '../lib/adminAccess';
import { catalog, singleCourse } from '../data/catalog';
import AuthShell from '../components/auth/AuthShell.vue';
import FieldError from '../components/auth/FieldError.vue';

const auth = useAuth();
const route = useRoute();
const router = useRouter();

const email = ref('');
const password = ref('');
const showPassword = ref(false);
const capsLock = ref(false);
const loading = ref(false);
const error = ref('');
const emailInput = ref<HTMLInputElement>();

const notices: Record<string, string> = {
  sesion: 'Su sesión terminó. Inicie sesión de nuevo para continuar.',
  'password-actualizada': 'Su contraseña se actualizó. Ya puede iniciar sesión.',
};
const notice = computed(() => notices[String(route.query.aviso ?? '')] ?? '');

// Sin destino previo: con un curso, a sus módulos; con varios, al catálogo.
const home = singleCourse ? { name: 'modules', params: { courseId: catalog[0].id } } : { name: 'catalog' };
const nextPath = computed(() => {
  const n = route.query.next;
  return typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : null;
});

async function submit() {
  if (loading.value) return;
  error.value = '';
  if (!email.value.trim() || !password.value) {
    error.value = 'Ingrese su correo electrónico y su contraseña.';
    return;
  }
  loading.value = true;
  try {
    const data = await api.auth.login(email.value.trim(), password.value);
    auth.setSession(data.access_token, data.user);
    // Sin destino previo, las cuentas administrativas van a su panel.
    if (!nextPath.value && (await useAdminAccess().check())) {
      await router.push({ name: 'admin' });
      return;
    }
    await router.push(nextPath.value ?? home);
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
}

async function signOut() {
  const request = api.auth.logout().catch(() => undefined);
  auth.clearSession();
  await request;
}

function onKey(e: KeyboardEvent) {
  capsLock.value = e.getModifierState?.('CapsLock') ?? false;
}

onMounted(() => emailInput.value?.focus());
const input =
  'mt-2 h-12 w-full rounded-[3px] border border-ink-300 bg-white px-4 text-base text-ink-950 transition outline-none placeholder:text-ink-400 focus:border-ink-900 focus:ring-2 focus:ring-ink-200';
</script>

<template>
  <AuthShell title="Acceso al programa de capacitación" text="Fiscalía Especializada en Delitos Electorales del Estado de Tamaulipas.">
    <template v-if="auth.user.value">
      <p class="kicker">Sesión activa</p>
      <h1 class="mt-3 text-3xl font-semibold">{{ auth.fullName.value }}</h1>
      <p v-if="auth.user.value.email" class="mt-2 text-ink-600">{{ auth.user.value.email }}</p>
      <div class="mt-8 grid gap-3">
        <RouterLink :to="nextPath ?? home" class="btn-primary !min-h-12">Continuar <ArrowRight :size="16" /></RouterLink>
        <button class="btn-outline !min-h-12" @click="signOut"><LogOut :size="16" /> Cerrar sesión</button>
      </div>
    </template>

    <form v-else novalidate @submit.prevent="submit">
      <p class="kicker">Participantes registrados</p>
      <h1 class="mt-3 text-3xl font-semibold sm:text-4xl">Iniciar sesión</h1>
      <p class="mt-3 leading-7 text-ink-600">Use el correo electrónico y la contraseña con los que creó su cuenta.</p>

      <FieldError v-if="notice" kind="info" class="mt-6">{{ notice }}</FieldError>

      <div class="mt-8 space-y-6">
        <label class="block">
          <span class="kicker !text-ink-700">Correo electrónico</span>
          <input ref="emailInput" v-model="email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" :class="input" />
        </label>
        <label class="block">
          <span class="flex items-center justify-between gap-4">
            <span class="kicker !text-ink-700">Contraseña</span>
            <RouterLink :to="{ name: 'recovery' }" class="text-xs font-semibold text-ink-700 underline underline-offset-4 hover:text-ink-950">¿Olvidó su contraseña?</RouterLink>
          </span>
          <span class="relative block">
            <input v-model="password" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" :class="input" class="pr-12" @keydown="onKey" @keyup="onKey" />
            <button
              type="button"
              class="absolute top-1/2 right-1.5 mt-1 grid size-10 -translate-y-1/2 place-items-center text-ink-500 hover:text-ink-950"
              :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
              @click="showPassword = !showPassword"
            >
              <EyeOff v-if="showPassword" :size="18" /><Eye v-else :size="18" />
            </button>
          </span>
          <span v-if="capsLock" class="mt-1.5 block text-xs font-semibold text-ink-700">Bloq Mayús está activado.</span>
        </label>
      </div>

      <FieldError v-if="error" class="mt-6">{{ error }}</FieldError>

      <button type="submit" class="btn-primary mt-7 !min-h-12 w-full" :disabled="loading">
        <LoaderCircle v-if="loading" :size="16" class="animate-spin" />
        {{ loading ? 'Verificando…' : 'Iniciar sesión' }}
        <ArrowRight v-if="!loading" :size="16" />
      </button>

      <div class="mt-8 border-t border-ink-200 pt-6 text-center text-sm text-ink-600">
        ¿Aún no tiene cuenta?
        <RouterLink :to="{ name: 'register', query: nextPath ? { next: nextPath } : {} }" class="font-semibold text-ink-950 underline underline-offset-4">Crear cuenta</RouterLink>
      </div>
    </form>
  </AuthShell>
</template>
