<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, BookOpenText, CheckCircle2, ChevronLeft, Info, Keyboard, Lock, PartyPopper } from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { moduleKey, useSession } from '../lib/store';
import { formatTime } from '../lib/format';
import VideoPlayer from '../components/VideoPlayer.vue';
import ProgressRing from '../components/ProgressRing.vue';

const { course, module } = useCurrentCourse();
const mod = computed(() => module.value!);
const session = useSession();
const progress = session.progress(moduleKey(course.value.id, mod.value.id));

const tab = ref<'about' | 'topics'>('topics');
const justFinished = ref(false);

const watchedPct = computed(() => {
  if (progress.videoDone) return 100;
  return progress.duration ? Math.min(Math.round((progress.watched / progress.duration) * 100), 99) : 0;
});
const remaining = computed(() => Math.max(progress.duration - progress.watched, 0));
const examRoute = computed(() => ({
  name: progress.completedAt ? 'result' : 'exam',
  params: { courseId: course.value.id, moduleId: mod.value.id },
}));

function onProgress(v: { watched: number; position: number; duration: number }) {
  progress.watched = Math.max(progress.watched, v.watched);
  progress.position = v.position >= v.duration - 1 ? 0 : v.position;
  if (v.duration) progress.duration = v.duration;
}
function onCompleted() {
  if (!progress.videoDone) justFinished.value = true;
  progress.videoDone = true;
}

const shortcuts = [
  ['Espacio / K', 'Reproducir o pausar'],
  ['← / →', 'Retroceder o avanzar 5 s'],
  ['J', 'Retroceder 10 s'],
  ['M', 'Silenciar'],
  ['F', 'Pantalla completa'],
];
</script>

<template>
  <div>
    <!-- Escenario del video -->
    <section class="relative isolate bg-ink-950">
      <div class="absolute inset-x-0 top-0 -z-10 mx-auto h-full max-w-4xl bg-accent-700/20 blur-[100px]" />
      <div class="mx-auto max-w-6xl sm:px-6 sm:py-6 md:py-8">
        <div class="hidden items-center justify-between pb-4 text-sm sm:flex">
          <RouterLink :to="{ name: 'modules', params: { courseId: course.id } }" class="flex items-center gap-1 text-white/60 transition hover:text-white">
            <ChevronLeft :size="18" /> Módulos
          </RouterLink>
          <span class="truncate pl-4 text-white/50">{{ course.shortTitle }} · Módulo {{ mod.number }}</span>
        </div>
        <VideoPlayer
          :src="mod.video.src"
          :title="mod.video.title"
          :subtitle="`Módulo ${mod.number}`"
          :watched="progress.watched"
          :position="progress.position"
          :unlocked="progress.videoDone"
          class="shadow-2xl shadow-black/50"
          @progress="onProgress"
          @completed="onCompleted"
        />
      </div>
    </section>

    <div class="mx-auto grid max-w-6xl gap-8 px-4 py-6 sm:px-6 md:py-10 lg:grid-cols-[1fr_340px]">
      <!-- Estado y llamada a la acción (primero en móvil) -->
      <aside class="lg:order-2 lg:sticky lg:top-24 lg:self-start">
        <div
          v-if="justFinished"
          class="animate-fade-up mb-4 flex items-start gap-3 rounded-2xl bg-gold-100 p-4 text-sm text-ink-800 ring-1 ring-gold-300"
        >
          <PartyPopper :size="20" class="mt-0.5 shrink-0 text-gold-700" />
          <p><b>¡Video concluido!</b> Ya puedes presentar la evaluación del módulo.</p>
        </div>

        <div class="card p-5 sm:p-6">
          <div class="flex items-center gap-4">
            <ProgressRing :value="watchedPct" :size="64" :stroke="6" />
            <div>
              <p class="font-bold text-ink-900">{{ progress.videoDone ? 'Video concluido' : 'Avance del video' }}</p>
              <p class="text-sm text-ink-500">
                <template v-if="progress.videoDone">Reproducción completa registrada</template>
                <template v-else-if="progress.duration">Faltan {{ formatTime(remaining) }} por ver</template>
                <template v-else>Reproduce el video para comenzar</template>
              </p>
            </div>
          </div>

          <RouterLink
            v-if="progress.videoDone"
            :to="examRoute"
            class="btn-primary mt-5 !min-h-12 w-full text-base"
          >
            {{ progress.completedAt ? 'Ver registro' : progress.evaluationId ? 'Continuar evaluación' : 'Presentar evaluación' }}
            <ArrowRight :size="18" />
          </RouterLink>
          <button v-else disabled class="btn mt-5 !min-h-12 w-full bg-ink-100 text-ink-500 !opacity-100">
            <Lock :size="16" /> Evaluación bloqueada
          </button>
          <p v-if="!progress.videoDone" class="mt-3 flex gap-2 text-xs leading-5 text-ink-500">
            <Info :size="14" class="mt-0.5 shrink-0" /> Se habilita al terminar el video. Puedes pausar y retomar cuando quieras.
          </p>
        </div>

        <details class="card mt-4 hidden p-5 lg:block">
          <summary class="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-ink-700">
            <Keyboard :size="17" /> Atajos de teclado
          </summary>
          <dl class="mt-4 space-y-2 text-sm">
            <div v-for="[k, v] in shortcuts" :key="k" class="flex justify-between gap-3">
              <dt><kbd class="rounded-md border border-ink-200 bg-ink-50 px-1.5 py-0.5 font-mono text-xs">{{ k }}</kbd></dt>
              <dd class="text-ink-500">{{ v }}</dd>
            </div>
          </dl>
        </details>
      </aside>

      <!-- Información del módulo -->
      <section class="min-w-0 lg:order-1">
        <p class="eyebrow">Módulo {{ mod.number }}</p>
        <h1 class="mt-1 text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">{{ mod.title }}</h1>

        <div class="mt-6 flex gap-1 rounded-xl bg-ink-100 p-1 sm:inline-flex" role="tablist">
          <button
            v-for="t in [{ id: 'topics', label: 'Temas del video' }, { id: 'about', label: 'Acerca del módulo' }] as const"
            :key="t.id"
            role="tab"
            :aria-selected="tab === t.id"
            class="flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition sm:flex-none"
            :class="tab === t.id ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-800'"
            @click="tab = t.id"
          >
            {{ t.label }}
          </button>
        </div>

        <ol v-if="tab === 'topics'" class="mt-6 divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-200 bg-white">
          <li v-for="(t, i) in mod.topics" :key="t.title" class="flex gap-4 p-4 sm:p-5">
            <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-ink-100 text-sm font-bold text-ink-700">{{ i + 1 }}</span>
            <div class="min-w-0">
              <p class="font-semibold text-ink-900">{{ t.title }}</p>
              <p class="mt-0.5 text-sm leading-6 text-ink-500">{{ t.description }}</p>
            </div>
            <span v-if="t.basis" class="chip ml-auto hidden self-start bg-ink-100 text-ink-600 sm:inline-flex">{{ t.basis }}</span>
          </li>
        </ol>

        <div v-else class="mt-6 space-y-4 rounded-2xl border border-ink-200 bg-white p-5 sm:p-6">
          <p class="leading-7 text-ink-600">{{ mod.summary }}</p>
          <ul class="space-y-2 text-sm text-ink-700">
            <li class="flex items-center gap-2"><CheckCircle2 :size="17" class="text-gold-500" /> Video obligatorio, con reproducción completa.</li>
            <li class="flex items-center gap-2"><CheckCircle2 :size="17" class="text-gold-500" /> Evaluación de {{ mod.evaluation.questions }} reactivos de opción múltiple.</li>
            <li class="flex items-center gap-2"><CheckCircle2 :size="17" class="text-gold-500" /> Registro de tu participación al finalizar.</li>
          </ul>
          <RouterLink :to="{ name: 'course', params: { courseId: course.id } }" class="btn-outline">
            <BookOpenText :size="16" /> Ver contenido temático del curso
          </RouterLink>
        </div>
      </section>
    </div>
  </div>
</template>
