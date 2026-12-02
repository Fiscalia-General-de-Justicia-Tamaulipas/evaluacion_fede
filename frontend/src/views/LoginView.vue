<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { ArrowRight, BadgeCheck, Info, LogOut, MonitorPlay, Save, UserRound } from '@lucide/vue';
import { useSession } from '../lib/store';
import { catalog } from '../data/catalog';
import CredentialArt from '../components/art/CredentialArt.vue';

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
const preview = computed(() =>
  [form.first_name, form.paternal_surname, form.maternal_surname]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(' '),
);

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
  { icon: MonitorPlay, text: 'Video del módulo con tu avance guardado', cls: 'bg-coral-500' },
  { icon: BadgeCheck, text: 'Evaluación con calificación automática', cls: 'bg-amber-400 !text-navy-950' },
  { icon: Save, text: 'Participación registrada en la plataforma', cls: 'bg-sky-500' },
];
</script>

<template>
  <section class="relative isolate bg-sand px-4 py-8 sm:px-6 md:py-14">
    <div class="bg-dots absolute top-10 right-10 -z-10 size-32 text-navy-200" />
    <div class="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] overflow-hidden rounded-[2rem] bg-white shadow-lift lg:grid-cols-2">
      <!-- Panel ilustrado -->
      <aside class="relative isolate hidden flex-col overflow-hidden bg-primary-500 p-10 text-white lg:flex xl:p-12">
        <div class="absolute -top-24 -left-24 -z-10 size-80 rounded-full bg-primary-400" />
        <div class="absolute -right-20 -bottom-20 -z-10 size-72 rounded-full border-[36px] border-white/10" />
        <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="logo-invert h-14 w-auto self-start" />
        <CredentialArt class="my-6 w-full max-w-md self-center" />
        <h2 class="text-3xl leading-tight font-extrabold !text-white">Tu formación también es parte de la integridad electoral.</h2>
        <ul class="mt-6 space-y-3">
          <li v-for="p in perks" :key="p.text" class="flex items-center gap-3 font-semibold text-primary-50">
            <span class="grid size-9 shrink-0 place-items-center rounded-xl text-white" :class="p.cls"><component :is="p.icon" :size="18" /></span>
            {{ p.text }}
          </li>
        </ul>
      </aside>

      <!-- Formulario -->
      <div class="flex flex-col justify-center p-6 sm:p-10 xl:p-14">
        <div class="mx-auto w-full max-w-md">
          <div class="flex items-center justify-between lg:hidden">
            <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="h-12 w-auto" />
            <span class="grid size-12 place-items-center rounded-2xl bg-primary-50 text-primary-600"><UserRound :size="24" /></span>
          </div>

          <template v-if="session.participant.value && !touched">
            <p class="eyebrow mt-8 lg:mt-0"><span class="h-0.5 w-8 bg-primary-500" /> Sesión activa</p>
            <h1 class="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">¡Hola, {{ session.participant.value.first_name }}!</h1>
            <div class="mt-6 flex items-center gap-4 rounded-3xl bg-primary-50 p-4">
              <span class="grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 text-lg font-extrabold text-white">{{ session.initials.value }}</span>
              <div class="min-w-0">
                <p class="text-xs font-bold text-primary-700">Participante</p>
                <p class="truncate font-extrabold text-navy-900">{{ session.fullName.value }}</p>
              </div>
            </div>
            <div class="mt-7 grid gap-3">
              <RouterLink :to="nextPath ?? { name: 'modules', params: { courseId: catalog[0].id } }" class="btn-primary !min-h-13 text-base">
                Continuar <ArrowRight :size="18" />
              </RouterLink>
              <button class="btn-outline !min-h-13" @click="signOut"><LogOut :size="16" /> No soy yo, cerrar sesión</button>
            </div>
          </template>

          <form v-else novalidate @submit.prevent="submit">
            <p class="eyebrow mt-8 lg:mt-0"><span class="h-0.5 w-8 bg-primary-500" /> Ingreso de participante</p>
            <h1 class="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Inicia tu capacitación</h1>
            <p class="mt-3 leading-7 text-ink-600">Escribe tu nombre tal como debe aparecer en el registro de la evaluación.</p>

            <div class="mt-8 space-y-5">
              <label v-for="f in fields" :key="f.key" class="block">
                <span class="mb-2 block text-sm font-extrabold text-navy-800">{{ f.label }}</span>
                <div class="relative">
                  <UserRound :size="18" class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-navy-300" />
                  <input
                    v-model="form[f.key]"
                    :autocomplete="f.autocomplete"
                    :placeholder="f.placeholder"
                    maxlength="120"
                    autocapitalize="words"
                    :aria-invalid="touched && !!error(f.key)"
                    class="h-13 w-full rounded-2xl border-2 bg-sand pr-4 pl-11 text-base font-semibold text-navy-900 transition outline-none placeholder:font-normal placeholder:text-navy-300 focus:bg-white focus:ring-4"
                    :class="touched && error(f.key) ? 'border-coral-400 focus:ring-coral-100' : 'border-transparent focus:border-primary-400 focus:ring-primary-100'"
                  />
                </div>
                <span v-if="touched && error(f.key)" class="mt-1.5 block text-xs font-bold text-coral-600">{{ error(f.key) }}</span>
              </label>
            </div>

            <div class="mt-6 rounded-2xl border-2 border-dashed border-primary-200 bg-primary-50/60 px-4 py-3">
              <p class="text-xs font-bold text-primary-700">Así aparecerá tu nombre</p>
              <p class="mt-0.5 min-h-6 font-extrabold text-navy-900">{{ preview || '—' }}</p>
            </div>

            <button type="submit" class="btn-primary mt-7 !min-h-14 w-full text-base">Ingresar <ArrowRight :size="18" /></button>

            <p class="mt-5 flex gap-2 text-xs leading-5 text-ink-500">
              <Info :size="15" class="mt-0.5 shrink-0" />
              No necesitas contraseña. Tu nombre se guarda solo en esta pestaña del navegador hasta que inicies la evaluación.
            </p>
          </form>
        </div>
      </div>
    </div>
  </section>
</template>
