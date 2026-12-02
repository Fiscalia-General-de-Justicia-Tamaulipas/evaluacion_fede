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

function newParticipant() {
  session.signOut();
  router.push({ name: 'login' });
}
const print = () => window.print();
</script>

<template>
  <section class="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-14">
    <div class="card animate-fade-up overflow-hidden print:border-0 print:shadow-none">
      <div class="relative isolate overflow-hidden bg-ink-950 px-6 py-12 text-center text-white sm:py-16">
        <div class="bg-grid absolute inset-0 -z-10" />
        <div class="absolute top-0 left-1/2 -z-10 size-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-500/30 blur-3xl" />
        <span class="mx-auto grid size-20 place-items-center rounded-full bg-gradient-to-br from-gold-300 to-gold-700 shadow-xl shadow-gold-700/30 ring-8 ring-white/5">
          <Award :size="38" class="text-ink-950" />
        </span>
        <p class="mt-6 text-xs font-semibold tracking-[0.25em] text-gold-300 uppercase">Evaluación registrada</p>
        <h1 class="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">¡Concluiste el Módulo {{ mod.number }}!</h1>
        <p class="mx-auto mt-3 max-w-md text-white/65">Tu participación quedó registrada de forma exitosa en la plataforma institucional.</p>
      </div>

      <dl class="grid gap-px bg-ink-100 sm:grid-cols-2">
        <div class="flex gap-3 bg-white p-5 sm:p-6">
          <UserRound :size="20" class="mt-0.5 shrink-0 text-ink-400" />
          <div class="min-w-0">
            <dt class="text-xs text-ink-500">Participante</dt>
            <dd class="font-semibold text-ink-900">{{ session.fullName.value }}</dd>
          </div>
        </div>
        <div class="flex gap-3 bg-white p-5 sm:p-6">
          <CalendarCheck :size="20" class="mt-0.5 shrink-0 text-ink-400" />
          <div>
            <dt class="text-xs text-ink-500">Fecha de envío</dt>
            <dd class="font-semibold text-ink-900">{{ progress.completedAt ? formatDate(progress.completedAt) : '—' }}</dd>
          </div>
        </div>
        <div class="flex gap-3 bg-white p-5 sm:p-6">
          <Layers :size="20" class="mt-0.5 shrink-0 text-ink-400" />
          <div>
            <dt class="text-xs text-ink-500">Módulo</dt>
            <dd class="font-semibold text-ink-900">{{ mod.number }}. {{ mod.title }}</dd>
          </div>
        </div>
        <div class="flex gap-3 bg-white p-5 sm:p-6">
          <Hash :size="20" class="mt-0.5 shrink-0 text-ink-400" />
          <div>
            <dt class="text-xs text-ink-500">Folio de evaluación</dt>
            <dd class="font-semibold text-ink-900 tabular-nums">{{ progress.evaluationId ?? '—' }}</dd>
          </div>
        </div>
      </dl>

      <div class="border-t border-ink-100 p-6 text-center sm:p-8 print:hidden">
        <p class="text-sm text-ink-500">{{ course.title }}</p>
        <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <RouterLink v-if="nextModule" :to="{ name: 'player', params: { courseId: course.id, moduleId: nextModule.id } }" class="btn-primary">
            Siguiente módulo <ArrowRight :size="16" />
          </RouterLink>
          <RouterLink v-else :to="{ name: 'modules', params: { courseId: course.id } }" class="btn-primary">
            Ver mis módulos <ArrowRight :size="16" />
          </RouterLink>
          <button class="btn-outline" @click="print"><Printer :size="16" /> Imprimir comprobante</button>
          <button class="btn-ghost" @click="newParticipant"><UserRoundPlus :size="16" /> Registrar otro participante</button>
        </div>
      </div>
    </div>
  </section>
</template>
