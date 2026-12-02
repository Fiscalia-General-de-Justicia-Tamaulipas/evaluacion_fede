<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, LoaderCircle, Mail } from '@lucide/vue';
import { api } from '../lib/api';
import AuthShell from '../components/auth/AuthShell.vue';
import FieldError from '../components/auth/FieldError.vue';

const route = useRoute();
const router = useRouter();
/** El correo del backend enlaza a «/?reset_token=…»; el router lo trae aquí. */
const token = computed(() => (typeof route.query.reset_token === 'string' ? route.query.reset_token : ''));

const email = ref('');
const password = ref('');
const confirm = ref('');
const show = ref(false);
const loading = ref(false);
const error = ref('');
const success = ref('');

async function submit() {
  if (loading.value) return;
  error.value = '';
  success.value = '';
  if (token.value) {
    if (password.value.length < 8) return void (error.value = 'La contraseña debe tener al menos 8 caracteres.');
    if (password.value !== confirm.value) return void (error.value = 'Las contraseñas no coinciden.');
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
    return void (error.value = 'Ingrese un correo electrónico válido.');
  }
  loading.value = true;
  try {
    if (token.value) {
      await api.auth.resetPassword(token.value, password.value);
      await router.replace({ name: 'login', query: { aviso: 'password-actualizada' } });
    } else {
      success.value = (await api.auth.forgotPassword(email.value.trim())).message;
    }
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
}

const input =
  'mt-2 h-12 w-full rounded-[3px] border border-ink-300 bg-white px-4 text-base text-ink-950 transition outline-none placeholder:text-ink-400 focus:border-ink-900 focus:ring-2 focus:ring-ink-200';
</script>

<template>
  <AuthShell title="Recuperación de acceso" text="Por seguridad, el enlace para restablecer la contraseña se envía al correo registrado y tiene vigencia limitada.">
    <form novalidate @submit.prevent="submit">
      <component :is="token ? KeyRound : Mail" :size="32" :stroke-width="1.6" class="text-ink-900" />
      <p class="kicker mt-5">{{ token ? 'Restablecer contraseña' : 'Recuperar contraseña' }}</p>
      <h1 class="mt-3 text-3xl font-semibold">{{ token ? 'Defina una contraseña nueva' : '¿Olvidó su contraseña?' }}</h1>
      <p class="mt-3 leading-7 text-ink-600">
        {{ token ? 'Use al menos 8 caracteres. Después podrá iniciar sesión con ella.' : 'Escriba el correo con el que creó su cuenta y le enviaremos un enlace para restablecerla.' }}
      </p>

      <div class="mt-8 space-y-6">
        <label v-if="!token" class="block">
          <span class="kicker !text-ink-700">Correo electrónico</span>
          <input v-model="email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" :class="input" />
        </label>
        <template v-else>
          <label class="block">
            <span class="kicker !text-ink-700">Contraseña nueva</span>
            <span class="relative block">
              <input v-model="password" :type="show ? 'text' : 'password'" autocomplete="new-password" :class="input" class="pr-12" />
              <button type="button" class="absolute top-1/2 right-1.5 mt-1 grid size-10 -translate-y-1/2 place-items-center text-ink-500 hover:text-ink-950" :aria-label="show ? 'Ocultar contraseña' : 'Mostrar contraseña'" @click="show = !show">
                <EyeOff v-if="show" :size="18" /><Eye v-else :size="18" />
              </button>
            </span>
          </label>
          <label class="block">
            <span class="kicker !text-ink-700">Confirmar contraseña</span>
            <input v-model="confirm" :type="show ? 'text' : 'password'" autocomplete="new-password" :class="input" />
          </label>
        </template>
      </div>

      <FieldError v-if="success" kind="success" class="mt-6">{{ success }}</FieldError>
      <FieldError v-if="error" class="mt-6">{{ error }}</FieldError>

      <button type="submit" class="btn-primary mt-7 !min-h-12 w-full" :disabled="loading">
        <LoaderCircle v-if="loading" :size="16" class="animate-spin" />
        {{ token ? 'Guardar contraseña' : success ? 'Enviar de nuevo' : 'Enviar enlace' }}
        <ArrowRight v-if="!loading" :size="16" />
      </button>

      <div class="mt-8 border-t border-ink-200 pt-6 text-center">
        <RouterLink :to="{ name: 'login' }" class="inline-flex items-center gap-2 text-sm font-semibold text-ink-800 hover:text-ink-950"><ArrowLeft :size="15" /> Volver a iniciar sesión</RouterLink>
      </div>
    </form>
  </AuthShell>
</template>
