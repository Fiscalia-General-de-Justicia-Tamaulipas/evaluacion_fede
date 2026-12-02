<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { ArrowRight, BadgeCheck, Info, LogOut, MonitorPlay, Save, UserRound } from '@lucide/vue';
import { useSession } from '../lib/store';
import { catalog } from '../data/catalog';

const session = useSession();
const route = useRoute();
const router = useRouter();

const form = reactive({
  first_name: session.participant.value?.first_name ?? '',
  paternal_surname: session.participant.value?.paternal_surname ?? '',
  maternal_surname: session.participant.value?.maternal_surname ?? '',
});
const touched = ref(false);

// Mismas reglas que el backend (ParticipantIn: 2 a 120 caracteres).
const fields = [
  { key: 'first_name', label: 'Nombre(s)', autocomplete: 'given-name', placeholder: 'Ej. María Fernanda' },
  { key: 'paternal_surname', label: 'Apellido paterno', autocomplete: 'family-name', placeholder: 'Ej. García' },
  { key: 'maternal_surname', label: 'Apellido materno', autocomplete: 'additional-name', placeholder: 'Ej. López' },
] as const;
type Key = (typeof fields)[number]['key'];

function error(key: Key): string {
  const v = form[key].trim();
  if (!v) return 'Este campo es obligatorio.';
  if (v.length < 2) return 'Escribe al menos 2 caracteres.';
  if (v.length > 120) return 'Máximo 120 caracteres.';
  return '';
}
const valid = computed(() => fields.every((f) => !error(f.key)));
const preview = computed(() => [form.first_name, form.paternal_surname, form.maternal_surname].map((s) => s.trim()).filter(Boolean).join(' '));

const nextPath = computed(() => {
  const n = route.query.next;
  return typeof n === 'string' && n.startsWith('/') ? n : null;
});

function submit() {
  touched.value = true;
  if (!valid.value) return;
  session.signIn({ ...form });
  if (nextPath.value) router.push(nextPath.value);
  else router.push({ name: 'modules', params: { courseId: catalog[0].id } });
}

function signOut() {
  session.signOut();
  form.first_name = form.paternal_surname = form.maternal_surname = '';
  touched.value = false;
}

const perks = [
  { icon: MonitorPlay, text: 'Video del módulo con tu avance guardado.' },
  { icon: BadgeCheck, text: 'Evaluación con calificación automática.' },
  { icon: Save, text: 'Participación registrada en la plataforma institucional.' },
];
</script>

<template>
  <section class="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 sm:px-6 md:py-12 lg:grid-cols-2 lg:gap-0">
    <!-- Panel institucional -->
    <aside class="relative isolate hidden overflow-hidden rounded-3xl bg-ink-950 p-10 text-white lg:flex lg:flex-col lg:rounded-r-none">
      <div class="bg-grid absolute inset-0 -z-10" />
      <div class="absolute -top-24 -right-24 -z-10 size-96 rounded-full bg-accent-600/40 blur-3xl" />
      <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="logo-invert h-16 w-auto self-start" />
      <div class="mt-auto pt-16">
        <h2 class="text-4xl leading-tight font-extrabold tracking-tight text-balance">Tu formación también es parte de la integridad electoral.</h2>
        <ul class="mt-8 space-y-4">
          <li v-for="p in perks" :key="p.text" class="flex items-center gap-3 text-white/75">
            <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10"><component :is="p.icon" :size="18" class="text-gold-300" /></span>
            {{ p.text }}
          </li>
        </ul>
      </div>
    </aside>

    <!-- Formulario -->
    <div class="card flex flex-col justify-center p-6 sm:p-10 lg:rounded-l-none lg:p-14">
      <div class="mx-auto w-full max-w-md">
        <div class="flex items-center gap-3 lg:hidden">
          <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="h-12 w-auto" />
        </div>

        <template v-if="session.participant.value && !touched">
          <p class="eyebrow mt-8 lg:mt-0">Sesión activa</p>
          <h1 class="mt-2 text-3xl font-bold tracking-tight text-ink-900">Hola, {{ session.participant.value.first_name }}</h1>
          <div class="mt-6 flex items-center gap-4 rounded-2xl bg-ink-50 p-4">
            <span class="grid size-12 place-items-center rounded-full bg-ink-900 font-bold text-white">{{ session.initials.value }}</span>
            <div class="min-w-0">
              <p class="text-xs text-ink-500">Participante</p>
              <p class="truncate font-semibold text-ink-900">{{ session.fullName.value }}</p>
            </div>
          </div>
          <div class="mt-6 grid gap-3">
            <RouterLink :to="nextPath ?? { name: 'modules', params: { courseId: catalog[0].id } }" class="btn-primary !min-h-12">
              Continuar <ArrowRight :size="18" />
            </RouterLink>
            <button class="btn-outline !min-h-12" @click="signOut"><LogOut :size="16" /> No soy yo, cerrar sesión</button>
          </div>
        </template>

        <form v-else novalidate @submit.prevent="submit">
          <p class="eyebrow mt-8 lg:mt-0">Ingreso de participante</p>
          <h1 class="mt-2 text-3xl font-bold tracking-tight text-ink-900">Inicia tu capacitación</h1>
          <p class="mt-2 text-sm leading-6 text-ink-500">Escribe tu nombre tal como debe aparecer en el registro de la evaluación.</p>

          <div class="mt-8 space-y-5">
            <label v-for="f in fields" :key="f.key" class="block">
              <span class="mb-1.5 block text-sm font-semibold text-ink-800">{{ f.label }}</span>
              <div class="relative">
                <UserRound :size="18" class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-400" />
                <input
                  v-model="form[f.key]"
                  :autocomplete="f.autocomplete"
                  :placeholder="f.placeholder"
                  maxlength="120"
                  autocapitalize="words"
                  :aria-invalid="touched && !!error(f.key)"
                  class="h-12 w-full rounded-xl border bg-ink-50 pr-4 pl-11 text-base text-ink-900 transition outline-none placeholder:text-ink-400 focus:bg-white focus:ring-4"
                  :class="touched && error(f.key) ? 'border-accent-400 focus:ring-accent-100' : 'border-ink-200 focus:border-ink-500 focus:ring-ink-100'"
                />
              </div>
              <span v-if="touched && error(f.key)" class="mt-1.5 block text-xs font-medium text-accent-700">{{ error(f.key) }}</span>
            </label>
          </div>

          <div class="mt-6 rounded-xl border border-ink-200 bg-ink-50 px-4 py-3">
            <p class="text-xs text-ink-500">Así aparecerá tu nombre</p>
            <p class="mt-0.5 min-h-6 font-semibold text-ink-900">{{ preview || '—' }}</p>
          </div>

          <button type="submit" class="btn-primary mt-6 !min-h-12 w-full text-base">Ingresar <ArrowRight :size="18" /></button>

          <p class="mt-5 flex gap-2 text-xs leading-5 text-ink-500">
            <Info :size="15" class="mt-0.5 shrink-0" />
            No necesitas contraseña. Tu nombre se guarda solo en esta pestaña del navegador hasta que inicies la evaluación.
          </p>
        </form>
      </div>
    </div>
  </section>
</template>
