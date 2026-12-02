<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { AlertTriangle, BadgeCheck, Check, CircleX, Copy, LoaderCircle, RefreshCw } from '@lucide/vue';
import { api, type CertificateVerification } from '../lib/api';
import { formatCertificateFolio, formatCertificateName } from '../lib/certificate-format';
import SealMark from '../components/SealMark.vue';

/** Página pública a la que apunta el código QR de la constancia: /verificar/:folio */
const route = useRoute();
const folio = computed(() => String(route.params.folio ?? ''));
const link = computed(() => `${window.location.origin}/verificar/${encodeURIComponent(folio.value)}`);

const state = ref<'loading' | 'valid' | 'invalid' | 'error'>('loading');
const data = ref<CertificateVerification | null>(null);
const message = ref('');
const copied = ref<'folio' | 'link' | null>(null);

const issued = computed(() => {
  const d = data.value?.issued_at ? new Date(data.value.issued_at) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' }) : 'Fecha no disponible';
});

async function load() {
  state.value = 'loading';
  data.value = null;
  message.value = '';
  try {
    const res = await api.certificates.verify(folio.value);
    if (!res?.valid) {
      state.value = 'invalid';
      message.value = res?.message || 'No se encontró una constancia válida con este folio.';
      return;
    }
    data.value = res;
    state.value = 'valid';
  } catch (e) {
    state.value = 'error';
    message.value = (e as Error).message;
  }
}

async function copy(value: string, target: 'folio' | 'link') {
  try {
    await navigator.clipboard.writeText(value);
    copied.value = target;
    setTimeout(() => (copied.value = null), 2500);
  } catch {
    message.value = 'No se pudo copiar automáticamente. Selecciónelo y cópielo manualmente.';
  }
}

onMounted(load);
watch(folio, load);
</script>

<template>
  <section class="relative isolate min-h-[70dvh] bg-paper px-4 py-10 sm:px-6 sm:py-16">
    <div class="bg-facets-gray absolute inset-0 -z-10" />
    <div class="mx-auto max-w-3xl">
      <p class="kicker text-center">Verificación de constancias</p>
      <h1 class="mt-3 text-center text-3xl font-semibold sm:text-4xl">Consulta de autenticidad</h1>

      <div v-if="state === 'loading'" class="mt-12 flex flex-col items-center gap-3 text-sm text-ink-600">
        <LoaderCircle :size="30" class="animate-spin text-ink-900" /> Consultando el folio…
      </div>

      <!-- Constancia válida -->
      <article v-else-if="state === 'valid' && data" class="relative isolate mt-10 overflow-hidden border border-ink-300 bg-white p-2 shadow-doc">
        <div class="relative border border-ink-200 px-6 py-8 sm:px-12 sm:py-12">
          <SealMark class="absolute top-1/2 left-1/2 -z-10 h-[70%] -translate-x-1/2 -translate-y-1/2 opacity-[0.05]" />
          <div class="flex flex-wrap items-center justify-between gap-5 border-b-2 border-ink-900 pb-6">
            <div class="flex items-center gap-5">
              <img src="/logo_fgjtam.png" alt="FGJ Tamaulipas" class="h-10 w-auto sm:h-12" />
              <span class="h-9 w-px bg-ink-200" />
              <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="h-10 w-auto sm:h-12" />
            </div>
            <p class="tag border-ink-900 bg-ink-900 text-white"><BadgeCheck :size="14" class="mr-1.5" /> Constancia válida</p>
          </div>

          <p class="kicker mt-10 text-center">Otorgada a</p>
          <p class="mt-3 text-center font-serif text-2xl font-semibold text-balance text-ink-950 sm:text-4xl">{{ formatCertificateName(data.user_name ?? '') }}</p>
          <p class="mx-auto mt-5 max-w-xl text-center leading-7 text-ink-600">
            Por acreditar el curso <i class="font-serif text-ink-900">{{ data.course?.name }}</i>.
          </p>

          <dl class="mt-10 grid border-t border-ink-200 sm:grid-cols-2">
            <div class="border-b border-ink-200 py-4 sm:pr-6">
              <dt class="kicker">Folio</dt>
              <dd class="mt-1 flex items-center gap-3">
                <span class="font-mono text-sm font-semibold break-all text-ink-950">{{ formatCertificateFolio(data.folio ?? folio) }}</span>
                <button class="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-ink-700 hover:text-ink-950" @click="copy(formatCertificateFolio(data.folio ?? folio), 'folio')">
                  <Check v-if="copied === 'folio'" :size="13" /><Copy v-else :size="13" /> {{ copied === 'folio' ? 'Copiado' : 'Copiar' }}
                </button>
              </dd>
            </div>
            <div class="border-b border-ink-200 py-4 sm:pl-6">
              <dt class="kicker">Fecha de emisión</dt>
              <dd class="mt-1 text-sm font-semibold text-ink-950">{{ issued }}</dd>
            </div>
            <div v-if="data.municipality" class="border-b border-ink-200 py-4 sm:pr-6">
              <dt class="kicker">Municipio</dt>
              <dd class="mt-1 text-sm font-semibold text-ink-950">{{ data.municipality }}</dd>
            </div>
            <div v-if="data.sector" class="border-b border-ink-200 py-4 sm:pl-6">
              <dt class="kicker">Institución o sector</dt>
              <dd class="mt-1 text-sm font-semibold text-ink-950">{{ data.sector }}</dd>
            </div>
          </dl>
          <p class="mt-6 text-center text-sm text-ink-600">Emitida por la Fiscalía Especializada en Delitos Electorales del Estado de Tamaulipas.</p>
        </div>
      </article>

      <!-- No válida o error -->
      <div v-else class="mx-auto mt-10 max-w-xl border border-ink-300 bg-white p-8 text-center shadow-doc">
        <component :is="state === 'invalid' ? CircleX : AlertTriangle" :size="36" :stroke-width="1.6" class="mx-auto text-ink-900" />
        <h2 class="mt-4 text-2xl font-semibold">{{ state === 'invalid' ? 'Constancia no encontrada' : 'No se pudo consultar' }}</h2>
        <p class="mt-2 leading-7 text-ink-600">{{ message }}</p>
        <p class="mt-4 font-mono text-sm break-all text-ink-700">Folio consultado: {{ folio }}</p>
        <button v-if="state === 'error'" class="btn-primary mt-6" @click="load"><RefreshCw :size="16" /> Reintentar</button>
      </div>

      <div v-if="state !== 'loading'" class="mt-8 flex flex-wrap justify-center gap-3">
        <button v-if="state === 'valid'" class="btn-outline" @click="copy(link, 'link')">
          <Check v-if="copied === 'link'" :size="16" /><Copy v-else :size="16" /> {{ copied === 'link' ? 'Enlace copiado' : 'Copiar enlace de verificación' }}
        </button>
        <RouterLink to="/" class="btn-ghost">Ir al inicio</RouterLink>
      </div>
    </div>
  </section>
</template>
