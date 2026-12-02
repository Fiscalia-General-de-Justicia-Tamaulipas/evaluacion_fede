<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { ArrowRight, Award, CalendarCheck, Hash, Layers, Printer, UserRound, UserRoundPlus } from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { moduleKey, useSession } from '../lib/store';
import { formatDate } from '../lib/format';

const router = useRouter();
const { course, module } = useCurrentCourse();
const mod = computed(() => module.value!);
const session = useSession();
const progress = session.peek(moduleKey(course.value.id, mod.value.id));
const nextModule = computed(() => course.value.modules.find((m) => m.number === mod.value.number + 1));

// Confeti decorativo (posiciones fijas para que no cambie en cada render).
const confetti = Array.from({ length: 26 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  delay: `${(i % 9) * 0.18}s`,
  color: ['#12a497', '#ef5543', '#fbb738', '#2a8fe0', '#2f408a'][i % 5],
  rotate: `${(i * 53) % 360}deg`,
  w: i % 3 === 0 ? 8 : 12,
}));

function newParticipant() {
  session.signOut();
  router.push({ name: 'login' });
}
const print = () => window.print();
</script>

<template>
  <section class="relative isolate overflow-hidden bg-sand px-4 py-10 sm:px-6 sm:py-16">
    <div class="pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 overflow-hidden print:hidden" aria-hidden="true">
      <span
        v-for="(c, i) in confetti"
        :key="i"
        class="confetti absolute top-0 block h-3 rounded-sm"
        :style="{ left: c.left, animationDelay: c.delay, background: c.color, transform: `rotate(${c.rotate})`, width: `${c.w}px` }"
      />
    </div>

    <div class="mx-auto max-w-3xl text-center">
      <span class="mx-auto grid size-24 animate-fade-up place-items-center rounded-full bg-amber-400 shadow-xl shadow-amber-500/40 ring-8 ring-white">
        <Award :size="46" class="text-navy-950" />
      </span>
      <p class="eyebrow mt-6 justify-center text-coral-500">Evaluación registrada</p>
      <h1 class="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">¡Concluiste el Módulo {{ mod.number }}!</h1>
      <p class="mx-auto mt-4 max-w-lg text-lg text-ink-600">Tu participación quedó registrada de forma exitosa en la plataforma institucional.</p>
    </div>

    <!-- Comprobante -->
    <div class="relative mx-auto mt-10 max-w-3xl rounded-[2rem] bg-white p-3 shadow-lift print:shadow-none">
      <div class="rounded-[1.6rem] border-2 border-dashed border-primary-200 p-6 sm:p-10">
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-navy-50 pb-6">
          <div class="flex items-center gap-4">
            <img src="/logo_fgjtam.png" alt="FGJ Tamaulipas" class="h-11 w-auto" />
            <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="h-11 w-auto" />
          </div>
          <span class="chip bg-primary-500 text-white">Comprobante de participación</span>
        </div>
        <p class="mt-6 text-xs font-extrabold tracking-wider text-navy-400 uppercase">Participante</p>
        <p class="mt-1 text-2xl font-extrabold text-navy-900 sm:text-3xl">{{ session.fullName.value }}</p>
        <p class="mt-2 text-ink-600">Envió la evaluación del curso <b class="text-navy-800">{{ course.title }}</b>.</p>

        <dl class="mt-8 grid gap-3 sm:grid-cols-3">
          <div class="rounded-2xl bg-primary-50 p-4">
            <dt class="flex items-center gap-1.5 text-xs font-bold text-primary-700"><Layers :size="14" /> Módulo</dt>
            <dd class="mt-1 font-extrabold text-navy-900">{{ mod.number }}. {{ mod.title }}</dd>
          </div>
          <div class="rounded-2xl bg-coral-50 p-4">
            <dt class="flex items-center gap-1.5 text-xs font-bold text-coral-600"><CalendarCheck :size="14" /> Fecha de envío</dt>
            <dd class="mt-1 font-extrabold text-navy-900">{{ progress.completedAt ? formatDate(progress.completedAt) : '—' }}</dd>
          </div>
          <div class="rounded-2xl bg-amber-50 p-4">
            <dt class="flex items-center gap-1.5 text-xs font-bold text-amber-700"><Hash :size="14" /> Folio de evaluación</dt>
            <dd class="mt-1 font-extrabold text-navy-900 tabular-nums">{{ progress.evaluationId ?? '—' }}</dd>
          </div>
        </dl>
        <p class="mt-6 flex items-center gap-2 text-xs text-navy-400"><UserRound :size="14" /> {{ course.issuer }}</p>
      </div>
    </div>

    <div class="mx-auto mt-8 flex max-w-3xl flex-col gap-3 sm:flex-row sm:justify-center print:hidden">
      <RouterLink v-if="nextModule" :to="{ name: 'player', params: { courseId: course.id, moduleId: nextModule.id } }" class="btn-primary !min-h-13">
        Siguiente módulo <ArrowRight :size="16" />
      </RouterLink>
      <RouterLink v-else :to="{ name: 'modules', params: { courseId: course.id } }" class="btn-primary !min-h-13">Ver mis módulos <ArrowRight :size="16" /></RouterLink>
      <button class="btn-outline !min-h-13" @click="print"><Printer :size="16" /> Imprimir comprobante</button>
      <button class="btn-ghost !min-h-13" @click="newParticipant"><UserRoundPlus :size="16" /> Registrar otro participante</button>
    </div>
  </section>
</template>

<style scoped>
.confetti {
  animation: fall 3.2s cubic-bezier(0.3, 0.6, 0.4, 1) both;
}
@keyframes fall {
  from {
    opacity: 1;
    translate: 0 -40px;
  }
  to {
    opacity: 0;
    translate: 0 320px;
  }
}
</style>
