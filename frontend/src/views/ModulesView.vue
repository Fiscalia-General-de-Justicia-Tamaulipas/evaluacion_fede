<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { Award, Check, Copy, Download, LoaderCircle, Lock, RefreshCw, ShieldCheck } from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { api, type CertificateData } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useProgress } from '../lib/progress';
import { formatCertificateFolio } from '../lib/certificate-format';
import { roman } from '../lib/topics';
import { MAX_ATTEMPTS, PASSING_SCORE } from '../data/catalog';
import CourseHeader from '../components/CourseHeader.vue';
import ModuleCard from '../components/ModuleCard.vue';
import SectionHead from '../components/SectionHead.vue';
import FieldError from '../components/auth/FieldError.vue';

const { course } = useCurrentCourse();
const { isAuthenticated, fullName } = useAuth();
const { statusOf, loaded, loading, error, refresh } = useProgress();

const passedCount = computed(() => course.value.modules.filter((m) => statusOf(m.apiId)?.passed).length);
const allPassed = computed(() => isAuthenticated.value && loaded.value && passedCount.value === course.value.modules.length);

// ---------- Constancia ----------
const generating = ref(false);
const certError = ref('');
const certificate = ref<CertificateData | null>(null);
const copied = ref(false);
const verifyUrl = computed(() => (certificate.value ? `${window.location.origin}/verificar/${encodeURIComponent(certificate.value.folio)}` : ''));

async function generate() {
  if (!allPassed.value || generating.value) return;
  generating.value = true;
  certError.value = '';
  try {
    const data = await api.certificates.generate();
    certificate.value = data;
    // pdf-lib y qrcode pesan: se cargan solo al emitir la constancia.
    const { generateCourseCertificate } = await import('../lib/certificate');
    await generateCourseCertificate(data);
  } catch (e) {
    certError.value = (e as Error).message || 'No se pudo generar la constancia. Inténtelo de nuevo.';
  } finally {
    generating.value = false;
  }
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(verifyUrl.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2500);
  } catch {
    certError.value = 'No se pudo copiar. Seleccione el enlace y cópielo manualmente.';
  }
}
</script>

<template>
  <div>
    <CourseHeader :course="course" />

    <div class="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-20">
      <SectionHead number="01" label="Módulos del curso" />

      <div v-if="!isAuthenticated" class="mt-8 flex flex-col gap-5 border border-ink-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div>
          <p class="font-serif text-xl font-semibold text-ink-950">Inicie sesión para presentar los módulos</p>
          <p class="mt-1 text-[15px] leading-7 text-ink-600">Su avance, intentos y calificaciones se guardan en su cuenta.</p>
        </div>
        <div class="flex shrink-0 flex-wrap gap-3">
          <RouterLink :to="{ name: 'login', query: { next: $route.fullPath } }" class="btn-primary">Iniciar sesión</RouterLink>
          <RouterLink :to="{ name: 'register', query: { next: $route.fullPath } }" class="btn-outline">Crear cuenta</RouterLink>
        </div>
      </div>
      <FieldError v-else-if="error && !loaded" class="mt-8">
        No se pudo consultar su avance. {{ error }}
        <button class="ml-1 underline underline-offset-2" @click="refresh">Reintentar</button>
      </FieldError>
      <p v-else-if="loading && !loaded" class="mt-8 flex items-center gap-2 text-sm text-ink-600"><LoaderCircle :size="16" class="animate-spin" /> Consultando su avance…</p>

      <div class="mt-8 grid grid-cols-[minmax(0,1fr)] gap-6 sm:grid-cols-2 xl:grid-cols-3">
        <ModuleCard v-for="m in course.modules" :key="m.id" v-reveal :course="course" :module="m" />
      </div>

      <!-- Constancia -->
      <section id="constancia" class="mt-20 scroll-mt-28">
        <SectionHead number="02" label="Constancia" />
        <div class="mt-8 grid grid-cols-[minmax(0,1fr)] overflow-hidden border border-ink-200 bg-white lg:grid-cols-[0.85fr_1.15fr]">
          <div class="relative isolate overflow-hidden bg-ink-900 p-7 text-white sm:p-10">
            <div class="bg-facets absolute inset-0 -z-10" />
            <Award :size="34" :stroke-width="1.5" />
            <h2 class="mt-5 font-serif text-2xl leading-snug font-semibold !text-white sm:text-3xl">Constancia de acreditación</h2>
            <p class="mt-3 leading-7 text-white/85">
              Se emite en PDF con folio único y código QR para verificar su autenticidad en línea. Se requiere acreditar los
              {{ course.modules.length }} módulos con al menos {{ PASSING_SCORE }} puntos.
            </p>
          </div>

          <div class="p-7 sm:p-10">
            <!-- Avance hacia la constancia -->
            <ol class="grid gap-2">
              <li v-for="m in course.modules" :key="m.id" class="flex items-center gap-4 border-b border-ink-100 pb-3">
                <span
                  class="grid size-8 shrink-0 place-items-center border text-xs font-semibold"
                  :class="statusOf(m.apiId)?.passed ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-300 text-ink-600'"
                >
                  <Check v-if="statusOf(m.apiId)?.passed" :size="15" :stroke-width="2.5" />
                  <template v-else>{{ roman(m.number) }}</template>
                </span>
                <span class="min-w-0 flex-1 truncate text-sm font-semibold text-ink-900">{{ m.title }}</span>
                <span class="shrink-0 text-sm text-ink-600 tabular-nums">
                  {{ statusOf(m.apiId)?.best_score != null ? `${statusOf(m.apiId)?.best_score} / 100` : '—' }}
                </span>
              </li>
            </ol>

            <template v-if="allPassed">
              <p class="mt-6 leading-7 text-ink-700">
                Se emitirá a nombre de <b class="text-ink-950">{{ fullName }}</b>, tal como lo registró en su cuenta.
              </p>
              <button class="btn-primary mt-6 !min-h-12 w-full sm:w-auto" :disabled="generating" @click="generate">
                <LoaderCircle v-if="generating" :size="16" class="animate-spin" />
                <Download v-else :size="16" />
                {{ generating ? 'Generando constancia…' : certificate ? 'Descargar de nuevo' : 'Descargar constancia (PDF)' }}
              </button>

              <div v-if="certificate" class="mt-6 border-l-2 border-ink-900 bg-ink-50 px-5 py-4">
                <p class="flex items-center gap-2 text-sm font-semibold text-ink-950"><ShieldCheck :size="16" /> Constancia emitida</p>
                <dl class="mt-3 grid gap-2 text-sm">
                  <div class="flex flex-wrap gap-x-3"><dt class="text-ink-600">Folio</dt><dd class="font-mono font-semibold text-ink-950">{{ formatCertificateFolio(certificate.folio) }}</dd></div>
                  <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <dt class="text-ink-600">Verificación</dt>
                    <dd class="min-w-0"><RouterLink :to="{ name: 'verify', params: { folio: certificate.folio } }" class="break-all text-ink-950 underline underline-offset-4">{{ verifyUrl }}</RouterLink></dd>
                    <button class="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-700 hover:text-ink-950" @click="copyLink">
                      <Check v-if="copied" :size="13" /><Copy v-else :size="13" /> {{ copied ? 'Copiado' : 'Copiar enlace' }}
                    </button>
                  </div>
                </dl>
              </div>
            </template>
            <p v-else class="mt-6 flex gap-3 text-[15px] leading-7 text-ink-600">
              <Lock :size="17" class="mt-1 shrink-0 text-ink-500" />
              <span v-if="isAuthenticated">
                {{ passedCount }} de {{ course.modules.length }} módulos acreditados. La descarga se habilita al acreditar todos. Cada módulo admite {{ MAX_ATTEMPTS }} intentos.
              </span>
              <span v-else>Inicie sesión para consultar su avance y descargar su constancia.</span>
            </p>
            <FieldError v-if="certError" class="mt-6">
              {{ certError }} <button class="ml-1 underline underline-offset-2" @click="generate"><RefreshCw :size="13" class="inline" /> Reintentar</button>
            </FieldError>
          </div>
        </div>
        <p class="mt-5 flex gap-2 text-sm leading-6 text-ink-600">
          <ShieldCheck :size="16" class="mt-0.5 shrink-0" /> Cualquier persona puede comprobar una constancia escaneando su código QR o abriendo el enlace de verificación.
        </p>
      </section>
    </div>
  </div>
</template>
