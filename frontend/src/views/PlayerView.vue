<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, Check, ChevronRight, ClipboardList, Info, Keyboard, Lock, PlayCircle } from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { moduleKey, useSession } from '../lib/store';
import { formatDuration, formatTime } from '../lib/format';
import { roman, topicIcons } from '../lib/topics';
import VideoPlayer from '../components/VideoPlayer.vue';
import SectionHead from '../components/SectionHead.vue';

const { course, module } = useCurrentCourse();
const mod = computed(() => module.value!);
const session = useSession();
const progress = session.progress(moduleKey(course.value.id, mod.value.id));

const tab = ref<'topics' | 'about'>('topics');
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
const examLabel = computed(() => (progress.completedAt ? 'Ver registro' : progress.evaluationId ? 'Continuar evaluación' : 'Presentar evaluación'));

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
    <!-- Sala de proyección -->
    <section class="bg-ink-900">
      <div class="mx-auto max-w-7xl sm:px-6 sm:pt-6 sm:pb-8">
        <nav class="hidden flex-wrap items-center gap-1.5 pb-5 text-xs tracking-wide text-white/70 sm:flex" aria-label="Migas de pan">
          <RouterLink to="/" class="hover:text-white">Inicio</RouterLink>
          <ChevronRight :size="13" />
          <RouterLink :to="{ name: 'modules', params: { courseId: course.id } }" class="hover:text-white">{{ course.shortTitle }}</RouterLink>
          <ChevronRight :size="13" />
          <span class="text-white/90">Módulo {{ roman(mod.number) }}</span>
        </nav>
        <VideoPlayer
          :src="mod.video.src"
          :title="mod.video.title"
          :subtitle="`Módulo ${roman(mod.number)}`"
          :watched="progress.watched"
          :position="progress.position"
          :unlocked="progress.videoDone"
          @progress="onProgress"
          @completed="onCompleted"
        />
      </div>
    </section>

    <div class="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 md:py-14 lg:grid-cols-[minmax(0,1fr)_340px]">
      <!-- Estado del módulo (primero en móvil) -->
      <aside class="space-y-5 lg:order-2 lg:sticky lg:top-28 lg:self-start">
        <div v-if="justFinished" class="animate-fade-up border-l-2 border-ink-900 bg-ink-50 px-4 py-3 text-sm text-ink-800">
          <b>Reproducción concluida.</b> La evaluación del módulo está disponible.
        </div>

        <div class="card">
          <div class="border-b border-ink-200 bg-ink-900 px-6 py-4">
            <p class="kicker !text-white/85">Contenido del módulo</p>
          </div>
          <div class="px-6 pt-5">
            <div class="flex justify-between text-xs font-semibold tracking-wider text-ink-500 uppercase">
              <span>Material visto</span><span class="tabular-nums">{{ watchedPct }} %</span>
            </div>
            <div class="mt-2 h-1 bg-ink-100"><div class="h-full bg-ink-900 transition-all duration-700" :style="{ width: `${watchedPct}%` }" /></div>
            <p class="mt-2 text-xs text-ink-500">
              <template v-if="progress.videoDone">Reproducción íntegra registrada.</template>
              <template v-else-if="progress.duration">Restan {{ formatTime(remaining) }}.</template>
              <template v-else>Inicie la reproducción del video.</template>
            </p>
          </div>

          <ol class="mt-4 border-t border-ink-200">
            <li class="flex items-center gap-4 border-b border-ink-200 bg-ink-50 px-6 py-4">
              <PlayCircle :size="20" :stroke-width="1.6" class="text-ink-900" />
              <div class="min-w-0 flex-1">
                <p class="text-sm font-semibold text-ink-950">1. Material audiovisual</p>
                <p class="text-xs text-ink-500">{{ progress.duration ? formatDuration(progress.duration) : 'En reproducción' }}</p>
              </div>
              <Check v-if="progress.videoDone" :size="18" class="text-ink-900" />
            </li>
            <li class="border-b border-ink-200">
              <RouterLink v-if="progress.videoDone" :to="examRoute" class="flex items-center gap-4 px-6 py-4 transition hover:bg-ink-50">
                <ClipboardList :size="20" :stroke-width="1.6" class="text-ink-900" />
                <div class="min-w-0 flex-1">
                  <p class="text-sm font-semibold text-ink-950">2. Evaluación</p>
                  <p class="text-xs text-ink-500">{{ mod.evaluation.questions }} reactivos</p>
                </div>
                <Check v-if="progress.completedAt" :size="18" class="text-ink-900" />
                <ArrowRight v-else :size="16" class="text-ink-500" />
              </RouterLink>
              <div v-else class="flex items-center gap-4 px-6 py-4 text-ink-500">
                <ClipboardList :size="20" :stroke-width="1.6" />
                <div class="min-w-0 flex-1">
                  <p class="text-sm font-semibold">2. Evaluación</p>
                  <p class="text-xs">Disponible al concluir el video</p>
                </div>
                <Lock :size="16" />
              </div>
            </li>
          </ol>

          <div class="p-6">
            <RouterLink v-if="progress.videoDone" :to="examRoute" class="btn-primary !min-h-12 w-full">{{ examLabel }} <ArrowRight :size="16" /></RouterLink>
            <button v-else disabled class="btn !min-h-12 w-full border border-ink-200 bg-ink-50 text-ink-400 !opacity-100"><Lock :size="15" /> Evaluación bloqueada</button>
            <p v-if="!progress.videoDone" class="mt-3 flex gap-2 text-xs leading-5 text-ink-500">
              <Info :size="14" class="mt-0.5 shrink-0" /> Puede pausar y retomar el video; el avance se conserva.
            </p>
          </div>
        </div>

        <details class="card hidden p-5 lg:block">
          <summary class="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-ink-800"><Keyboard :size="16" /> Atajos de teclado</summary>
          <dl class="mt-4 space-y-2 text-sm">
            <div v-for="[k, v] in shortcuts" :key="k" class="flex justify-between gap-3">
              <dt><kbd class="rounded-[2px] border border-ink-300 bg-ink-50 px-1.5 py-0.5 font-mono text-xs">{{ k }}</kbd></dt>
              <dd class="text-ink-600">{{ v }}</dd>
            </div>
          </dl>
        </details>
      </aside>

      <!-- Información del módulo -->
      <section class="min-w-0 lg:order-1">
        <p class="kicker">Módulo {{ roman(mod.number) }} · {{ course.shortTitle }}</p>
        <h1 class="mt-3 text-3xl leading-tight font-semibold sm:text-4xl">{{ mod.title }}</h1>

        <div class="mt-8 flex h-11 gap-8 border-b border-ink-200" role="tablist">
          <button
            v-for="t in [{ id: 'topics', label: 'Temas del video' }, { id: 'about', label: 'Acerca del módulo' }] as const"
            :key="t.id"
            role="tab"
            :aria-selected="tab === t.id"
            class="relative text-[13px] font-semibold tracking-[0.08em] uppercase transition"
            :class="tab === t.id ? 'text-ink-950 after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:bg-ink-900' : 'text-ink-500 hover:text-ink-950'"
            @click="tab = t.id"
          >
            {{ t.label }}
          </button>
        </div>

        <ol v-if="tab === 'topics'" class="mt-2">
          <li v-for="(t, i) in mod.topics" :key="t.title" class="grid grid-cols-[3rem_1fr] gap-x-3 border-b border-ink-100 py-5">
            <span class="font-serif text-xl text-ink-300">{{ String(i + 1).padStart(2, '0') }}</span>
            <div>
              <p class="flex items-center gap-2.5 font-semibold text-ink-950">
                <component :is="topicIcons[t.icon]" :size="16" :stroke-width="1.6" class="text-ink-400" /> {{ t.title }}
              </p>
              <p class="mt-1 text-[15px] leading-7 text-ink-600">{{ t.description }}</p>
            </div>
          </li>
        </ol>
        <div v-else class="mt-8">
          <p class="font-serif text-xl leading-9 text-ink-800">{{ mod.summary }}</p>
          <div class="mt-8"><SectionHead label="Condiciones" /></div>
          <ul class="mt-5 space-y-3 text-[15px] text-ink-700">
            <li class="flex gap-3"><Check :size="18" class="mt-0.5 shrink-0" /> Reproducción íntegra del material audiovisual.</li>
            <li class="flex gap-3"><Check :size="18" class="mt-0.5 shrink-0" /> Evaluación de {{ mod.evaluation.questions }} reactivos de opción múltiple.</li>
            <li class="flex gap-3"><Check :size="18" class="mt-0.5 shrink-0" /> Registro de la participación al finalizar.</li>
          </ul>
          <RouterLink :to="{ name: 'course', params: { courseId: course.id } }" class="btn-outline mt-8">Contenido temático del curso <ArrowRight :size="16" /></RouterLink>
        </div>
      </section>
    </div>
  </div>
</template>
