<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, CheckCircle2, ChevronRight, ClipboardList, House, Info, Keyboard, Lock, PartyPopper, PlayCircle } from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { moduleKey, useSession } from '../lib/store';
import { formatDuration, formatTime } from '../lib/format';
import { topicIcons, tone } from '../lib/theme';
import VideoPlayer from '../components/VideoPlayer.vue';
import ProgressRing from '../components/ProgressRing.vue';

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
  <div class="bg-sand">
    <div class="mx-auto max-w-7xl px-0 pb-12 sm:px-6 sm:pt-6">
      <nav class="hidden flex-wrap items-center gap-1.5 pb-5 text-sm font-semibold text-navy-400 sm:flex" aria-label="Migas de pan">
        <RouterLink to="/" class="flex items-center gap-1 hover:text-primary-600"><House :size="15" /> Inicio</RouterLink>
        <ChevronRight :size="15" />
        <RouterLink :to="{ name: 'modules', params: { courseId: course.id } }" class="hover:text-primary-600">{{ course.shortTitle }}</RouterLink>
        <ChevronRight :size="15" />
        <span class="text-primary-600">Módulo {{ mod.number }}</span>
      </nav>

      <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <!-- Video + información -->
        <div class="min-w-0">
          <div class="bg-navy-950 sm:rounded-3xl sm:p-2 sm:shadow-lift">
            <VideoPlayer
              :src="mod.video.src"
              :title="mod.video.title"
              :subtitle="`Módulo ${mod.number}`"
              :watched="progress.watched"
              :position="progress.position"
              :unlocked="progress.videoDone"
              @progress="onProgress"
              @completed="onCompleted"
            />
          </div>

          <div class="px-4 pt-6 sm:px-0">
            <div
              v-if="justFinished"
              class="animate-fade-up mb-5 flex items-center gap-3 rounded-3xl bg-amber-400 p-4 text-navy-950 shadow-lg shadow-amber-500/20"
            >
              <span class="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/50"><PartyPopper :size="22" /></span>
              <p class="flex-1 text-sm"><b>¡Video concluido!</b> Ya puedes presentar la evaluación del módulo.</p>
              <RouterLink :to="examRoute" class="btn-navy hidden sm:inline-flex">{{ examLabel }} <ArrowRight :size="16" /></RouterLink>
            </div>

            <span class="chip bg-coral-100 text-coral-600">Módulo {{ mod.number }}</span>
            <h1 class="mt-3 text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">{{ mod.title }}</h1>

            <div class="mt-6 flex gap-1 rounded-full bg-white p-1 shadow-soft sm:inline-flex" role="tablist">
              <button
                v-for="t in [{ id: 'topics', label: 'Temas del video' }, { id: 'about', label: 'Acerca del módulo' }] as const"
                :key="t.id"
                role="tab"
                :aria-selected="tab === t.id"
                class="flex-1 rounded-full px-5 py-2.5 text-sm font-bold transition sm:flex-none"
                :class="tab === t.id ? 'bg-navy-800 text-white' : 'text-navy-500 hover:text-navy-800'"
                @click="tab = t.id"
              >
                {{ t.label }}
              </button>
            </div>

            <ul v-if="tab === 'topics'" class="mt-6 grid gap-3 sm:grid-cols-2">
              <li v-for="(t, i) in mod.topics" :key="t.title" class="flex gap-4 rounded-3xl bg-white p-5 shadow-soft">
                <span class="grid size-11 shrink-0 place-items-center rounded-2xl" :class="tone(i).icon"><component :is="topicIcons[t.icon]" :size="20" /></span>
                <div class="min-w-0">
                  <p class="font-extrabold text-navy-900">{{ t.title }}</p>
                  <p class="mt-1 text-sm leading-6 text-ink-600">{{ t.description }}</p>
                </div>
              </li>
            </ul>
            <div v-else class="mt-6 rounded-3xl bg-white p-6 shadow-soft">
              <p class="text-lg leading-8 text-ink-600">{{ mod.summary }}</p>
              <ul class="mt-5 space-y-3 text-[15px] font-semibold text-navy-800">
                <li class="flex items-center gap-3"><CheckCircle2 :size="20" class="text-primary-500" /> Video obligatorio, con reproducción completa.</li>
                <li class="flex items-center gap-3"><CheckCircle2 :size="20" class="text-coral-500" /> Evaluación de {{ mod.evaluation.questions }} reactivos de opción múltiple.</li>
                <li class="flex items-center gap-3"><CheckCircle2 :size="20" class="text-amber-500" /> Registro de tu participación al finalizar.</li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Panel lateral: lecciones del módulo -->
        <aside class="space-y-5 px-4 sm:px-0 lg:sticky lg:top-28 lg:self-start">
          <div class="card overflow-hidden">
            <div class="flex items-center gap-4 bg-navy-800 p-5 text-white">
              <ProgressRing :value="watchedPct" :size="58" :stroke="6" dark />
              <div>
                <p class="font-extrabold">{{ progress.videoDone ? 'Video concluido' : 'Tu avance' }}</p>
                <p class="text-sm text-navy-200">
                  <template v-if="progress.videoDone">Reproducción completa registrada</template>
                  <template v-else-if="progress.duration">Faltan {{ formatTime(remaining) }} por ver</template>
                  <template v-else>Reproduce el video para comenzar</template>
                </p>
              </div>
            </div>

            <p class="px-5 pt-5 text-xs font-extrabold tracking-wider text-coral-500 uppercase">Contenido del módulo</p>
            <ol class="space-y-2 p-3">
              <li class="flex items-center gap-3 rounded-2xl bg-primary-50 p-3 ring-2 ring-primary-200">
                <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-coral-500 text-white"><PlayCircle :size="20" /></span>
                <div class="min-w-0 flex-1">
                  <p class="text-sm font-extrabold text-navy-900">1. Video del módulo</p>
                  <p class="text-xs font-semibold text-navy-400">{{ progress.duration ? formatDuration(progress.duration) : 'En reproducción' }}</p>
                </div>
                <CheckCircle2 v-if="progress.videoDone" :size="22" class="shrink-0 text-primary-500" />
              </li>
              <li>
                <RouterLink
                  v-if="progress.videoDone"
                  :to="examRoute"
                  class="flex items-center gap-3 rounded-2xl p-3 transition hover:bg-sand"
                >
                  <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-400 text-navy-950"><ClipboardList :size="20" /></span>
                  <div class="min-w-0 flex-1">
                    <p class="text-sm font-extrabold text-navy-900">2. Evaluación</p>
                    <p class="text-xs font-semibold text-navy-400">{{ mod.evaluation.questions }} reactivos</p>
                  </div>
                  <CheckCircle2 v-if="progress.completedAt" :size="22" class="shrink-0 text-primary-500" />
                  <ArrowRight v-else :size="18" class="shrink-0 text-navy-400" />
                </RouterLink>
                <div v-else class="flex items-center gap-3 rounded-2xl p-3 opacity-60">
                  <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-400"><ClipboardList :size="20" /></span>
                  <div class="min-w-0 flex-1">
                    <p class="text-sm font-extrabold text-navy-900">2. Evaluación</p>
                    <p class="text-xs font-semibold text-navy-400">Se habilita al terminar el video</p>
                  </div>
                  <Lock :size="18" class="shrink-0 text-navy-400" />
                </div>
              </li>
            </ol>

            <div class="border-t border-navy-50 p-5">
              <RouterLink v-if="progress.videoDone" :to="examRoute" class="btn-primary !min-h-13 w-full text-base">{{ examLabel }} <ArrowRight :size="18" /></RouterLink>
              <button v-else disabled class="btn !min-h-13 w-full bg-navy-50 text-navy-400 !opacity-100"><Lock :size="16" /> Evaluación bloqueada</button>
              <p v-if="!progress.videoDone" class="mt-3 flex gap-2 text-xs leading-5 text-ink-500">
                <Info :size="14" class="mt-0.5 shrink-0" /> Puedes pausar y retomar cuando quieras: tu avance se guarda.
              </p>
            </div>
          </div>

          <details class="card hidden p-5 lg:block">
            <summary class="flex cursor-pointer list-none items-center gap-2 text-sm font-extrabold text-navy-800">
              <span class="grid size-8 place-items-center rounded-lg bg-sky-100 text-sky-600"><Keyboard :size="16" /></span> Atajos de teclado
            </summary>
            <dl class="mt-4 space-y-2 text-sm">
              <div v-for="[k, v] in shortcuts" :key="k" class="flex justify-between gap-3">
                <dt><kbd class="rounded-md border border-navy-100 bg-sand px-1.5 py-0.5 font-mono text-xs">{{ k }}</kbd></dt>
                <dd class="text-ink-600">{{ v }}</dd>
              </div>
            </dl>
          </details>
        </aside>
      </div>
    </div>
  </div>
</template>
