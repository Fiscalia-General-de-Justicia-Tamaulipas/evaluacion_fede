<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { AlertTriangle, ArrowLeft, ArrowRight, Award, Check, LoaderCircle, Pencil, RefreshCw, Send } from '@lucide/vue';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { useAuth } from '../lib/auth';
import { useProgress } from '../lib/progress';
import { useSurvey } from '../lib/survey';
import { formatDay } from '../lib/format';
import { roman } from '../lib/topics';
import { scaleLabel, SURVEY_COMMENTS_MAX, surveyQuestions, surveyScale, surveySections, type SurveyScaleValue } from '../data/survey';
import SurveyScale from '../components/survey/SurveyScale.vue';
import SurveyLevel from '../components/survey/SurveyLevel.vue';
import SectionHead from '../components/SectionHead.vue';
import FieldError from '../components/auth/FieldError.vue';

const router = useRouter();
const { course } = useCurrentCourse();
const auth = useAuth();
const progress = useProgress();
const survey = useSurvey(() => course.value.id);
const draft = survey.openDraft();
const modulesRoute = computed(() => ({ name: 'modules', params: { courseId: course.value.id } }));

type Phase = 'loading' | 'error' | 'intro' | 'form' | 'done';
const phase = ref<Phase>('loading');
const error = ref('');
const submitting = ref(false);
/** Distingue «acaba de enviarla» de «ya la había respondido». */
const justSent = ref(false);

// Pasos: un reactivo por pantalla, luego las observaciones y la revisión.
const total = surveyQuestions.length;
const OBSERVATIONS = total;
const REVIEW = total + 1;
const step = ref(0);
/** Se llegó al reactivo desde la revisión: al valorarlo se regresa a ella. */
const editing = ref(false);
const heading = ref<HTMLElement | null>(null);

const question = computed(() => surveyQuestions[step.value]);
const answered = computed(() => surveyQuestions.filter((x) => draft.answers[x.id] != null).length);
const allAnswered = computed(() => answered.value === total);
const firstPending = computed(() => surveyQuestions.findIndex((x) => draft.answers[x.id] == null));
/** Se avanza en orden; observaciones y revisión se abren al valorar todos los reactivos. */
const maxReachable = computed(() => (allAnswered.value ? REVIEW : firstPending.value));
const canContinue = computed(() => step.value < maxReachable.value);
const nextLabel = computed(() => (editing.value ? 'Volver a la revisión' : step.value === OBSERVATIONS ? 'Revisar y enviar' : 'Siguiente'));
const commentsLeft = computed(() => SURVEY_COMMENTS_MAX - draft.comments.length);

/** Reactivos de cada sección con su número consecutivo, para la revisión. */
const sections = surveySections.map((section) => ({
  ...section,
  items: surveyQuestions.map((x, index) => ({ ...x, index })).filter((x) => x.section.id === section.id),
}));

async function load() {
  phase.value = 'loading';
  error.value = '';
  try {
    await Promise.all([progress.refresh(), survey.load()]);
    // refresh() no rechaza: si falló, el avance no quedó cargado.
    if (!progress.loaded.value) throw new Error(progress.error.value || 'No se pudo consultar su avance en el curso.');
    // La encuesta se abre al acreditar todos los módulos.
    if (!course.value.modules.every((m) => progress.statusOf(m.apiId)?.passed)) return void router.replace(modulesRoute.value);
    if (survey.completed.value) return void (phase.value = 'done');
    step.value = allAnswered.value ? OBSERVATIONS : firstPending.value;
    phase.value = answered.value ? 'form' : 'intro';
  } catch (e) {
    error.value = (e as Error).message;
    phase.value = 'error';
  }
}

let advance: number | undefined;

function go(i: number) {
  if (i < 0 || i > maxReachable.value || submitting.value) return;
  window.clearTimeout(advance);
  editing.value = false;
  error.value = '';
  step.value = i;
  window.scrollTo({ top: 0 });
}

function next() {
  go(editing.value ? REVIEW : step.value + 1);
}

function edit(i: number) {
  go(i);
  editing.value = i < total;
}

function select(value: SurveyScaleValue) {
  if (!question.value || submitting.value) return;
  draft.answers[question.value.id] = value;
  // Avance automático, con una pausa para que se vea el peldaño marcado.
  const from = step.value;
  window.clearTimeout(advance);
  advance = window.setTimeout(() => {
    if (phase.value === 'form' && step.value === from) go(editing.value ? REVIEW : from + 1);
  }, 380);
}

async function send() {
  if (!allAnswered.value || submitting.value) return;
  submitting.value = true;
  error.value = '';
  try {
    await survey.submit();
    justSent.value = true;
    phase.value = 'done';
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    submitting.value = false;
  }
}

/** Al cambiar de paso con el teclado, el foco pasa al enunciado nuevo. */
function focusHeading() {
  if (document.activeElement === document.body) heading.value?.focus({ preventScroll: true });
}

function onKey(e: KeyboardEvent) {
  if (phase.value !== 'form') return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (question.value && /^[1-5]$/.test(e.key)) return void select(Number(e.key) as SurveyScaleValue);
  if (e.key === 'ArrowRight') next();
  if (e.key === 'ArrowLeft') go(step.value - 1);
}

onMounted(() => {
  window.addEventListener('keydown', onKey);
  void load();
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey);
  window.clearTimeout(advance);
});
</script>

<template>
  <div class="min-h-[calc(100dvh-4rem)] bg-paper">
    <!-- CARGANDO / ERROR -->
    <section v-if="phase === 'loading'" class="grid min-h-[60dvh] place-items-center text-ink-600">
      <div class="flex flex-col items-center gap-3 text-sm"><LoaderCircle :size="32" class="animate-spin text-ink-900" /> Preparando la encuesta…</div>
    </section>
    <section v-else-if="phase === 'error'" class="mx-auto max-w-md px-4 py-16 text-center">
      <AlertTriangle :size="34" class="mx-auto text-ink-900" />
      <h1 class="mt-4 text-2xl font-semibold">No se pudo abrir la encuesta</h1>
      <p class="mt-2 text-ink-600">{{ error }}</p>
      <div class="mt-6 flex flex-wrap justify-center gap-3">
        <button class="btn-primary" @click="load"><RefreshCw :size="16" /> Reintentar</button>
        <RouterLink :to="modulesRoute" class="btn-outline">Volver a los módulos</RouterLink>
      </div>
    </section>

    <!-- PRESENTACIÓN -->
    <section v-else-if="phase === 'intro'" class="mx-auto max-w-3xl px-4 py-10 sm:py-16">
      <div class="animate-fade-up border border-ink-200 bg-white shadow-doc">
        <div class="relative isolate overflow-hidden bg-ink-900 px-7 py-9 text-white sm:px-10">
          <div class="bg-facets absolute inset-0 -z-10" />
          <p class="kicker !text-white/75">Encuesta de satisfacción</p>
          <h1 class="mt-4 font-serif text-2xl leading-tight font-semibold !text-white sm:text-3xl">{{ course.title }}</h1>
        </div>
        <div class="p-7 sm:p-10">
          <div class="flex flex-wrap items-baseline justify-between gap-3 border-b border-ink-200 pb-5">
            <div class="min-w-0">
              <p class="kicker">Participante</p>
              <p class="mt-1 font-serif text-xl font-semibold text-ink-950">{{ auth.fullName.value }}</p>
            </div>
            <p class="tag border-ink-300 text-ink-700">Requisito para la constancia</p>
          </div>

          <p class="mt-8 leading-7 text-ink-700">
            Acreditó los {{ course.modules.length }} módulos del curso. Antes de emitir su constancia, valore la capacitación que recibió; toma alrededor de dos minutos.
          </p>

          <ol class="mt-6 space-y-4">
            <li v-for="(s, i) in surveySections" :key="s.id" class="flex gap-4">
              <span class="w-6 shrink-0 font-serif text-lg text-ink-500">{{ roman(i + 1) }}.</span>
              <p class="leading-7 text-ink-700"><b>{{ s.title }}.</b> {{ s.questions.length }} reactivos, uno por pantalla.</p>
            </li>
            <li class="flex gap-4">
              <span class="w-6 shrink-0 font-serif text-lg text-ink-500">{{ roman(surveySections.length + 1) }}.</span>
              <p class="leading-7 text-ink-700"><b>Observaciones adicionales.</b> Texto libre, opcional.</p>
            </li>
          </ol>

          <div class="mt-8"><SectionHead label="Escala de valoración" /></div>
          <ul class="mt-5 flex flex-wrap gap-x-7 gap-y-3 text-sm font-semibold text-ink-800">
            <li v-for="s in surveyScale" :key="s.value" class="flex items-center gap-2.5"><SurveyLevel :value="s.value" /> {{ s.label }}</li>
          </ul>

          <div class="mt-10 flex flex-col-reverse gap-3 border-t border-ink-200 pt-6 sm:flex-row sm:justify-end">
            <RouterLink :to="modulesRoute" class="btn-ghost">Volver a los módulos</RouterLink>
            <button class="btn-primary !min-h-12 !px-7" @click="phase = 'form'">Comenzar encuesta <ArrowRight :size="16" /></button>
          </div>
        </div>
      </div>
    </section>

    <!-- ENCUESTA ENVIADA -->
    <section v-else-if="phase === 'done'" class="mx-auto max-w-xl px-4 py-16 text-center sm:py-24">
      <span class="mx-auto grid size-14 animate-fade-up place-items-center rounded-full border-2 border-ink-900 bg-ink-900 text-white">
        <Check :size="26" :stroke-width="2.5" />
      </span>
      <p class="kicker mt-6">Encuesta de satisfacción</p>
      <h1 class="mt-3 text-3xl font-semibold text-balance sm:text-4xl">{{ justSent ? 'Encuesta enviada' : 'Encuesta respondida' }}</h1>
      <p class="mx-auto mt-3 max-w-md leading-7 text-ink-600">
        <template v-if="justSent">Gracias por su valoración. Ya puede descargar su constancia.</template>
        <template v-else>
          <template v-if="survey.submittedAt.value">La envió el {{ formatDay(survey.submittedAt.value) }}. </template>Su constancia está disponible.
        </template>
      </p>
      <div class="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <RouterLink :to="{ ...modulesRoute, hash: '#constancia' }" class="btn-primary !min-h-12"><Award :size="16" /> Obtener constancia</RouterLink>
        <RouterLink :to="modulesRoute" class="btn-outline !min-h-12">Ver módulos</RouterLink>
      </div>
    </section>

    <!-- ENCUESTA -->
    <template v-else>
      <div class="sticky top-16 z-30 border-b border-ink-200 bg-white md:top-[76px]">
        <div class="mx-auto flex max-w-3xl items-center gap-5 px-4 py-3 sm:px-6">
          <div class="min-w-0 flex-1">
            <p class="truncate text-xs font-semibold tracking-wider text-ink-500 uppercase">Encuesta de satisfacción · {{ course.shortTitle }}</p>
            <div
              class="mt-2 h-1 bg-ink-100"
              role="progressbar"
              aria-label="Reactivos valorados"
              :aria-valuenow="answered"
              aria-valuemin="0"
              :aria-valuemax="total"
            >
              <div class="h-full bg-ink-900 transition-all duration-500" :style="{ width: `${(answered / total) * 100}%` }" />
            </div>
          </div>
          <p class="shrink-0 font-serif text-lg font-semibold text-ink-950 tabular-nums">{{ answered }}<span class="text-ink-500">/{{ total }}</span></p>
        </div>
      </div>

      <div class="mx-auto max-w-3xl px-4 pt-8 pb-32 sm:px-6 md:pt-12 md:pb-16">
        <Transition name="slide" mode="out-in" @after-enter="focusHeading">
          <!-- Reactivo -->
          <div v-if="question" :key="question.id" class="border border-ink-200 bg-white p-6 shadow-doc sm:p-10">
            <div class="flex items-baseline gap-4 border-b border-ink-200 pb-5">
              <span class="font-serif text-4xl font-semibold text-ink-950">{{ String(step + 1).padStart(2, '0') }}</span>
              <span class="kicker">{{ question.section.title }} · {{ question.position }} de {{ question.section.questions.length }}</span>
            </div>
            <h1 ref="heading" tabindex="-1" class="mt-6 font-serif text-xl leading-9 font-medium outline-none sm:text-2xl sm:leading-10">{{ question.text }}</h1>
            <SurveyScale class="mt-8 sm:mt-10" :model-value="draft.answers[question.id]" :label="question.text" @update:model-value="select" />
            <p class="mt-8 hidden text-xs text-ink-500 md:block">
              Atajos: <kbd class="rounded-[2px] border border-ink-300 px-1 font-mono">5</kbd>–<kbd class="rounded-[2px] border border-ink-300 px-1 font-mono">1</kbd> para valorar,
              <kbd class="rounded-[2px] border border-ink-300 px-1 font-mono">←</kbd> <kbd class="rounded-[2px] border border-ink-300 px-1 font-mono">→</kbd> para navegar.
            </p>
          </div>

          <!-- Observaciones adicionales -->
          <div v-else-if="step === OBSERVATIONS" key="observaciones" class="border border-ink-200 bg-white p-6 shadow-doc sm:p-10">
            <div class="flex items-baseline gap-4 border-b border-ink-200 pb-5">
              <span class="font-serif text-4xl font-semibold text-ink-950">{{ String(total + 1).padStart(2, '0') }}</span>
              <span class="kicker">Opcional</span>
            </div>
            <h1 ref="heading" tabindex="-1" class="mt-6 font-serif text-xl leading-9 font-medium outline-none sm:text-2xl sm:leading-10">
              <label for="survey-comments">Observaciones adicionales</label>
            </h1>
            <p id="survey-comments-help" class="mt-2 leading-7 text-ink-600">Comentarios o sugerencias sobre el curso. Puede dejar este espacio en blanco.</p>
            <textarea
              id="survey-comments"
              v-model="draft.comments"
              rows="6"
              :maxlength="SURVEY_COMMENTS_MAX"
              aria-describedby="survey-comments-help survey-comments-count"
              class="mt-6 block w-full resize-y rounded-[3px] border border-ink-400 bg-white px-4 py-3 leading-7 text-ink-950 outline-none placeholder:text-ink-500 focus:border-ink-900 focus:ring-2 focus:ring-ink-200"
            />
            <p id="survey-comments-count" class="mt-2 text-right text-xs text-ink-500 tabular-nums">{{ commentsLeft }} caracteres disponibles</p>
          </div>

          <!-- Revisión -->
          <div v-else key="revision" class="border border-ink-200 bg-white p-6 shadow-doc sm:p-10">
            <p class="kicker">Revisión</p>
            <h1 ref="heading" tabindex="-1" class="mt-3 text-2xl font-semibold outline-none sm:text-3xl">Revise su valoración</h1>
            <p class="mt-2 leading-7 text-ink-600">Después de enviarla ya no podrá modificarla.</p>

            <section v-for="s in sections" :key="s.id" class="mt-8">
              <SectionHead :label="s.title" />
              <ol class="mt-2 divide-y divide-ink-100">
                <li v-for="item in s.items" :key="item.id" class="grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <p class="flex gap-3 text-[15px] leading-6 text-ink-800">
                    <span class="w-5 shrink-0 font-serif font-semibold text-ink-500 tabular-nums">{{ item.index + 1 }}.</span> {{ item.text }}
                  </p>
                  <div class="flex items-center justify-between gap-4 pl-8 sm:justify-end sm:pl-0">
                    <span class="flex items-center gap-2.5 text-sm font-semibold text-ink-950 sm:w-40">
                      <SurveyLevel :value="draft.answers[item.id]" /> {{ scaleLabel(draft.answers[item.id]) }}
                    </span>
                    <button class="btn-ghost !min-h-9 !px-2.5" :disabled="submitting" :aria-label="`Modificar el reactivo ${item.index + 1}`" @click="edit(item.index)">
                      <Pencil :size="14" /> Modificar
                    </button>
                  </div>
                </li>
              </ol>
            </section>

            <section class="mt-8">
              <SectionHead label="Observaciones adicionales" />
              <div class="mt-2 grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                <p class="text-[15px] leading-7 break-words whitespace-pre-line" :class="draft.comments.trim() ? 'text-ink-800' : 'text-ink-500'">
                  {{ draft.comments.trim() || 'Sin observaciones.' }}
                </p>
                <button class="btn-ghost !min-h-9 justify-self-end !px-2.5" :disabled="submitting" aria-label="Modificar las observaciones" @click="edit(OBSERVATIONS)">
                  <Pencil :size="14" /> Modificar
                </button>
              </div>
            </section>

            <FieldError v-if="error" class="mt-6">{{ error }}</FieldError>
          </div>
        </Transition>

        <div class="mt-6 hidden items-center justify-between md:flex">
          <button class="btn-outline" :disabled="step === 0 || submitting" @click="go(step - 1)"><ArrowLeft :size="16" /> Anterior</button>
          <button v-if="step === REVIEW" class="btn-primary !px-7" :disabled="submitting" @click="send">
            <LoaderCircle v-if="submitting" :size="16" class="animate-spin" /><Send v-else :size="15" />
            {{ submitting ? 'Enviando…' : error ? 'Reintentar envío' : 'Enviar encuesta' }}
          </button>
          <button v-else class="btn-primary !px-7" :disabled="!canContinue" @click="next">
            {{ nextLabel }} <ArrowRight :size="16" />
          </button>
        </div>
      </div>

      <!-- Barra inferior (móvil) -->
      <div class="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-white px-4 pt-3 md:hidden">
        <div class="flex items-center gap-2">
          <button class="btn-outline !px-3" :disabled="step === 0 || submitting" aria-label="Anterior" @click="go(step - 1)"><ArrowLeft :size="18" /></button>
          <button v-if="step === REVIEW" class="btn-primary flex-1" :disabled="submitting" @click="send">
            <LoaderCircle v-if="submitting" :size="16" class="animate-spin" /><Send v-else :size="15" />
            {{ submitting ? 'Enviando…' : error ? 'Reintentar envío' : 'Enviar encuesta' }}
          </button>
          <button v-else class="btn-primary flex-1" :disabled="!canContinue" @click="next">
            {{ nextLabel }} <ArrowRight :size="16" />
          </button>
        </div>
      </div>
    </template>
  </div>
</template>
