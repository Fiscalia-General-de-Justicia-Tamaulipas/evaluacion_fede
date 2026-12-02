<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { ArrowRight, Check, Printer, UserRoundPlus } from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { moduleKey, useSession } from '../lib/store';
import { formatDate } from '../lib/format';
import { roman } from '../lib/topics';
import SealMark from '../components/SealMark.vue';

const router = useRouter();
const { course, module } = useCurrentCourse();
const mod = computed(() => module.value!);
const session = useSession();
const progress = session.peek(moduleKey(course.value.id, mod.value.id));
const nextModule = computed(() => course.value.modules.find((m) => m.number === mod.value.number + 1));

function newParticipant() {
  session.signOut();
  router.push({ name: 'login' });
}
const print = () => window.print();
</script>

<template>
  <section class="bg-paper px-4 py-10 sm:px-6 sm:py-16 print:bg-white print:p-0">
    <div class="mx-auto max-w-3xl text-center print:hidden">
      <span class="mx-auto grid size-14 animate-fade-up place-items-center rounded-full border-2 border-ink-900">
        <Check :size="26" :stroke-width="2.5" class="text-ink-900" />
      </span>
      <p class="kicker mt-6">Evaluación registrada</p>
      <h1 class="mt-3 text-3xl font-semibold sm:text-4xl">Módulo {{ roman(mod.number) }} concluido</h1>
      <p class="mx-auto mt-3 max-w-lg text-ink-600">Su participación quedó registrada en la plataforma institucional.</p>
    </div>

    <!-- Comprobante -->
    <article class="relative isolate mx-auto mt-10 max-w-3xl overflow-hidden border border-ink-300 bg-white p-2 shadow-doc print:mt-0 print:shadow-none">
      <div class="relative border border-ink-200 px-7 py-9 sm:px-12 sm:py-12">
        <SealMark class="absolute top-1/2 left-1/2 -z-10 h-[70%] -translate-x-1/2 -translate-y-1/2 opacity-[0.05]" />
        <div class="flex flex-wrap items-center justify-between gap-5 border-b-2 border-ink-900 pb-6">
          <div class="flex items-center gap-5">
            <img src="/logo_fgjtam.png" alt="FGJ Tamaulipas" class="h-12 w-auto" />
            <span class="h-9 w-px bg-ink-200" />
            <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="h-12 w-auto" />
          </div>
          <div class="text-right">
            <p class="kicker">Comprobante de participación</p>
            <p class="mt-1 font-serif text-sm text-ink-600">Folio <span class="font-semibold text-ink-950 tabular-nums">{{ progress.evaluationId ?? '—' }}</span></p>
          </div>
        </div>

        <p class="kicker mt-10 text-center">Participante</p>
        <p class="mt-3 text-center font-serif text-3xl font-semibold text-ink-950 sm:text-4xl">{{ session.fullName.value }}</p>
        <p class="mx-auto mt-5 max-w-xl text-center leading-7 text-ink-600">
          Envió la evaluación del <b class="text-ink-900">Módulo {{ roman(mod.number) }}. {{ mod.title }}</b>, del curso
          <i class="font-serif">{{ course.title }}</i>.
        </p>

        <dl class="mt-10 grid border-t border-ink-200 sm:grid-cols-3 sm:divide-x sm:divide-ink-200">
          <div class="py-4 sm:px-4 sm:first:pl-0">
            <dt class="kicker">Fecha de envío</dt>
            <dd class="mt-1 text-sm font-semibold text-ink-950">{{ progress.completedAt ? formatDate(progress.completedAt) : '—' }}</dd>
          </div>
          <div class="py-4 sm:px-4">
            <dt class="kicker">Módulo</dt>
            <dd class="mt-1 text-sm font-semibold text-ink-950">{{ roman(mod.number) }} de {{ course.modules.length }}</dd>
          </div>
          <div class="py-4 sm:px-4">
            <dt class="kicker">Emite</dt>
            <dd class="mt-1 text-sm font-semibold text-ink-950">FEDE Tamaulipas</dd>
          </div>
        </dl>
      </div>
    </article>

    <div class="mx-auto mt-8 flex max-w-3xl flex-col gap-3 sm:flex-row sm:justify-center print:hidden">
      <RouterLink v-if="nextModule" :to="{ name: 'player', params: { courseId: course.id, moduleId: nextModule.id } }" class="btn-primary">
        Siguiente módulo <ArrowRight :size="16" />
      </RouterLink>
      <RouterLink v-else :to="{ name: 'modules', params: { courseId: course.id } }" class="btn-primary">Ver módulos <ArrowRight :size="16" /></RouterLink>
      <button class="btn-outline" @click="print"><Printer :size="16" /> Imprimir comprobante</button>
      <button class="btn-ghost" @click="newParticipant"><UserRoundPlus :size="16" /> Registrar otro participante</button>
    </div>
  </section>
</template>
