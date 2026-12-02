<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { ArrowRight, Info, LogOut } from '@lucide/vue';
import { useSession } from '../lib/store';
import { catalog, singleCourse } from '../data/catalog';
import SealMark from '../components/SealMark.vue';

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
  { key: 'first_name', label: 'Nombre(s)', autocomplete: 'given-name' },
  { key: 'paternal_surname', label: 'Apellido paterno', autocomplete: 'family-name' },
  { key: 'maternal_surname', label: 'Apellido materno', autocomplete: 'additional-name' },
] as const;
type Key = (typeof fields)[number]['key'];

function error(key: Key): string {
  const v = form[key].trim();
  if (!v) return 'Campo obligatorio.';
  if (v.length < 2) return 'Escriba al menos 2 caracteres.';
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

// Sin destino previo: con un curso, a sus módulos; con varios, al catálogo.
const home = singleCourse ? { name: 'modules', params: { courseId: catalog[0].id } } : { name: 'catalog' };

const nextPath = computed(() => {
  const n = route.query.next;
  return typeof n === 'string' && n.startsWith('/') ? n : null;
});

function submit() {
  touched.value = true;
  if (!valid.value) return;
  session.signIn({ ...form });
  if (nextPath.value) router.push(nextPath.value);
  else router.push(home);
}

function signOut() {
  session.signOut();
  form.first_name = form.paternal_surname = form.maternal_surname = '';
  touched.value = false;
}
</script>

<template>
  <section class="bg-paper px-4 py-10 sm:px-6 md:py-16">
    <div class="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] border border-ink-200 bg-white shadow-doc lg:grid-cols-[0.9fr_1.1fr]">
      <!-- Panel institucional -->
      <aside class="relative isolate hidden flex-col justify-between overflow-hidden bg-ink-900 p-10 text-white lg:flex">
        <div class="bg-facets absolute inset-0 -z-10" />
        <SealMark class="logo-invert absolute -right-[30%] -bottom-[10%] -z-10 h-[75%] opacity-[0.08]" />
        <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="logo-invert h-14 w-auto self-start" />
        <div>
          <span class="block h-px w-12 bg-white/40" />
          <h2 class="mt-6 font-serif text-3xl leading-snug font-semibold !text-white">Acceso al programa de capacitación</h2>
          <p class="mt-4 leading-7 text-white/80">Fiscalía Especializada en Delitos Electorales del Estado de Tamaulipas.</p>
        </div>
      </aside>

      <!-- Formulario -->
      <div class="p-7 sm:p-12">
        <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="mb-8 h-12 w-auto lg:hidden" />

        <template v-if="session.participant.value && !touched">
          <p class="kicker">Sesión activa</p>
          <h1 class="mt-3 text-3xl font-semibold">{{ session.fullName.value }}</h1>
          <p class="mt-3 text-ink-600">Su sesión permanece abierta en esta pestaña del navegador.</p>
          <div class="mt-8 grid gap-3">
            <RouterLink :to="nextPath ?? home" class="btn-primary !min-h-12">
              Continuar <ArrowRight :size="16" />
            </RouterLink>
            <button class="btn-outline !min-h-12" @click="signOut"><LogOut :size="16" /> Cambiar de participante</button>
          </div>
        </template>

        <form v-else novalidate @submit.prevent="submit">
          <p class="kicker">Registro de participante</p>
          <h1 class="mt-3 text-3xl font-semibold sm:text-4xl">Ingreso</h1>
          <p class="mt-3 leading-7 text-ink-600">Escriba su nombre completo tal como debe constar en el registro de la evaluación.</p>

          <div class="mt-8 space-y-6">
            <label v-for="f in fields" :key="f.key" class="block">
              <span class="kicker !text-ink-700">{{ f.label }}</span>
              <input
                v-model="form[f.key]"
                :autocomplete="f.autocomplete"
                maxlength="120"
                autocapitalize="words"
                :aria-invalid="touched && !!error(f.key)"
                class="mt-2 h-12 w-full rounded-[3px] border bg-white px-4 text-base text-ink-950 transition outline-none focus:border-ink-900 focus:ring-2 focus:ring-ink-200"
                :class="touched && error(f.key) ? 'border-ink-900 bg-ink-50' : 'border-ink-300'"
              />
              <span v-if="touched && error(f.key)" class="mt-1.5 block text-xs font-semibold text-ink-900">— {{ error(f.key) }}</span>
            </label>
          </div>

          <div class="mt-7 border-l-2 border-ink-900 bg-ink-50 px-4 py-3">
            <p class="kicker">Nombre en el registro</p>
            <p class="mt-1 min-h-7 font-serif text-lg font-semibold text-ink-950">{{ preview || '—' }}</p>
          </div>

          <button type="submit" class="btn-primary mt-7 !min-h-12 w-full">Ingresar <ArrowRight :size="16" /></button>

          <p class="mt-5 flex gap-2 text-xs leading-5 text-ink-500">
            <Info :size="14" class="mt-0.5 shrink-0" />
            No se requiere contraseña. El nombre se conserva únicamente en esta pestaña del navegador hasta iniciar la evaluación.
          </p>
        </form>
      </div>
    </div>
  </section>
</template>
