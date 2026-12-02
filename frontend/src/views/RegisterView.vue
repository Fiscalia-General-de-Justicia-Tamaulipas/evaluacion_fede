<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, LoaderCircle, MailCheck, RefreshCw } from '@lucide/vue';
import { api, type CatalogItem, type Municipality } from '../lib/api';
import { useAuth } from '../lib/auth';
import { catalog, singleCourse } from '../data/catalog';
import AuthShell from '../components/auth/AuthShell.vue';
import FieldError from '../components/auth/FieldError.vue';

const auth = useAuth();
const route = useRoute();
const router = useRouter();

const steps = [
  { title: 'Datos personales', short: 'Datos' },
  { title: 'Cuenta de acceso', short: 'Cuenta' },
  { title: 'Perfil', short: 'Perfil' },
  { title: 'Autoadscripción', short: 'Inclusión' },
];
const step = ref(0);
const heading = ref<HTMLElement>();

const form = reactive({
  first_name: '',
  paternal_surname: '',
  maternal_surname: '',
  curp: '',
  email: '',
  password: '',
  confirm: '',
  state_id: null as number | null,
  municipality_id: null as number | null,
  municipality_other: '',
  municipality_other_state: '',
  gender_id: null as number | null,
  gender_other: '',
  age_range_id: null as number | null,
  occupation_id: null as number | null,
  occupation_other: '',
  sector_id: null as number | null,
  education_level_id: null as number | null,
  indigenous_id: null as number | null,
  afro_mexican_id: null as number | null,
  disability_id: null as number | null,
  lgbtttiq_id: null as number | null,
});

// ---------- Catálogos (backend) ----------
const cat = reactive({
  states: [] as CatalogItem[],
  genders: [] as CatalogItem[],
  ageRanges: [] as CatalogItem[],
  occupations: [] as CatalogItem[],
  sectors: [] as CatalogItem[],
  yesNo: [] as CatalogItem[],
  education: [] as CatalogItem[],
});
const municipalities = ref<Municipality[]>([]);
const loadingCatalogs = ref(true);
const loadingMunicipalities = ref(false);
const catalogError = ref('');

async function loadCatalogs() {
  loadingCatalogs.value = true;
  catalogError.value = '';
  try {
    [cat.states, cat.genders, cat.ageRanges, cat.occupations, cat.sectors, cat.yesNo, cat.education] = await Promise.all([
      api.catalogs.states(),
      api.catalogs.genders(),
      api.catalogs.ageRanges(),
      api.catalogs.occupations(),
      api.catalogs.sectors(),
      api.catalogs.yesNo(),
      api.catalogs.educationLevels(),
    ]);
  } catch (e) {
    catalogError.value = `No se pudieron cargar los catálogos del registro. ${(e as Error).message}`;
  } finally {
    loadingCatalogs.value = false;
  }
}

watch(
  () => form.state_id,
  async (stateId) => {
    form.municipality_id = null;
    municipalities.value = [];
    if (!stateId) return;
    loadingMunicipalities.value = true;
    try {
      municipalities.value = await api.catalogs.municipalities(stateId);
    } catch (e) {
      catalogError.value = `No se pudieron cargar los municipios. ${(e as Error).message}`;
    } finally {
      loadingMunicipalities.value = false;
    }
  },
);

const isOther = (list: CatalogItem[], id: number | null) => list.find((x) => x.id === id)?.name.trim().toLowerCase() === 'otro';
const otherMunicipality = computed(() => municipalities.value.find((m) => m.id === form.municipality_id)?.is_other === true);
const otherGender = computed(() => isOther(cat.genders, form.gender_id));
const otherOccupation = computed(() => isOther(cat.occupations, form.occupation_id));

function normalizeCurp() {
  form.curp = form.curp
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 18);
}

// ---------- Validación por paso (mismas reglas que el proyecto publicado) ----------
const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
function validate(i: number): string {
  if (i === 0) {
    if (!form.first_name.trim() || !form.paternal_surname.trim() || !form.maternal_surname.trim()) return 'Complete su nombre y apellidos.';
    if (form.curp.length !== 18) return 'La CURP debe tener 18 caracteres.';
  }
  if (i === 1) {
    if (!form.email.trim()) return 'Ingrese su correo electrónico personal.';
    if (!emailOk(form.email.trim())) return 'Ingrese un correo electrónico válido.';
    if (form.password.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
    if (form.password !== form.confirm) return 'Las contraseñas no coinciden.';
  }
  if (i === 2) {
    if (!form.state_id) return 'Seleccione su estado.';
    if (!form.municipality_id) return 'Seleccione su municipio.';
    if (otherMunicipality.value && !form.municipality_other.trim()) return 'Escriba el nombre del municipio.';
    if (otherMunicipality.value && !form.municipality_other_state.trim()) return 'Escriba el nombre del estado.';
    if (!form.gender_id) return 'Seleccione su género.';
    if (otherGender.value && !form.gender_other.trim()) return 'Especifique su género.';
    if (!form.age_range_id) return 'Seleccione su rango de edad.';
    if (!form.occupation_id) return 'Seleccione su ocupación.';
    if (otherOccupation.value && !form.occupation_other.trim()) return 'Especifique su ocupación.';
    if (!form.sector_id) return 'Seleccione la institución o sector al que pertenece.';
    if (!form.education_level_id) return 'Seleccione su grado de estudios.';
  }
  if (i === 3) {
    if (!form.indigenous_id) return 'Indique si se autoadscribe como persona indígena.';
    if (!form.afro_mexican_id) return 'Indique si se autoadscribe como persona afromexicana.';
    if (!form.disability_id) return 'Indique si tiene alguna discapacidad.';
    if (!form.lgbtttiq_id) return 'Indique si se identifica como parte de la comunidad LGBTTTIQ+.';
  }
  return '';
}

const error = ref('');
const loading = ref(false);
const showPassword = ref(false);

async function focusHeading() {
  await nextTick();
  heading.value?.focus();
}
async function back() {
  if (step.value === 0 || loading.value) return;
  step.value -= 1;
  error.value = '';
  await focusHeading();
}
async function forward() {
  error.value = validate(step.value);
  if (error.value) return;
  step.value += 1;
  await focusHeading();
}

// ---------- Envío y verificación del correo ----------
const verifying = ref(false);
const code = ref('');
const notice = ref('');
const resending = ref(false);

async function submit() {
  if (step.value < steps.length - 1) return forward();
  if (loading.value) return;
  for (let i = 0; i < steps.length; i++) {
    error.value = validate(i);
    if (error.value) {
      step.value = i;
      return;
    }
  }
  loading.value = true;
  try {
    const email = form.email.trim();
    await api.auth.register({
      first_name: form.first_name.trim(),
      paternal_surname: form.paternal_surname.trim(),
      maternal_surname: form.maternal_surname.trim(),
      email,
      password: form.password,
      curp: form.curp,
      state_id: form.state_id!,
      municipality_id: form.municipality_id!,
      municipality_other: otherMunicipality.value ? form.municipality_other.trim() : null,
      municipality_other_state: otherMunicipality.value ? form.municipality_other_state.trim() : null,
      gender_id: form.gender_id,
      gender_other: otherGender.value ? form.gender_other.trim() : null,
      age_range_id: form.age_range_id,
      occupation_id: form.occupation_id,
      occupation_other: otherOccupation.value ? form.occupation_other.trim() : null,
      sector_id: form.sector_id,
      indigenous_id: form.indigenous_id,
      afro_mexican_id: form.afro_mexican_id,
      disability_id: form.disability_id,
      lgbtttiq_id: form.lgbtttiq_id,
      education_level_id: form.education_level_id,
    });
    verifying.value = true;
    notice.value = `Enviamos un código de verificación a ${email}.`;
    await focusHeading();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
}

const home = singleCourse ? { name: 'modules', params: { courseId: catalog[0].id } } : { name: 'catalog' };
const nextPath = computed(() => {
  const n = route.query.next;
  return typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : null;
});

async function verify() {
  if (loading.value) return;
  error.value = '';
  if (!/^\d{6}$/.test(code.value)) {
    error.value = 'Ingrese el código de 6 dígitos que recibió por correo.';
    return;
  }
  loading.value = true;
  try {
    const data = await api.auth.verifyEmail(form.email.trim(), code.value);
    auth.setSession(data.access_token, data.user);
    await router.push(nextPath.value ?? home);
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
}

async function resend() {
  if (resending.value) return;
  error.value = '';
  resending.value = true;
  try {
    notice.value = (await api.auth.resendCode(form.email.trim())).message;
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    resending.value = false;
  }
}

async function changeEmail() {
  verifying.value = false;
  code.value = '';
  notice.value = '';
  error.value = '';
  step.value = 1;
  await focusHeading();
}

onMounted(loadCatalogs);

const input =
  'mt-2 h-12 w-full rounded-[3px] border border-ink-300 bg-white px-4 text-base text-ink-950 transition outline-none placeholder:text-ink-400 focus:border-ink-900 focus:ring-2 focus:ring-ink-200 disabled:bg-ink-50 disabled:text-ink-500';
const label = 'kicker !text-ink-700';
const yesNoFields = [
  { key: 'indigenous_id', label: '¿Se autoadscribe como persona indígena?' },
  { key: 'afro_mexican_id', label: '¿Se autoadscribe como persona afromexicana?' },
  { key: 'disability_id', label: '¿Tiene alguna discapacidad?' },
  { key: 'lgbtttiq_id', label: '¿Se identifica como parte de la comunidad LGBTTTIQ+?' },
] as const;
</script>

<template>
  <AuthShell title="Registro de participantes" text="Cree su cuenta para presentar los módulos y obtener la constancia del curso." wide>
    <template #aside>
      <ol v-if="!verifying" class="mt-8 space-y-3 border-t border-white/25 pt-6">
        <li v-for="(s, i) in steps" :key="s.title" class="flex items-center gap-3 text-sm" :class="i === step ? 'font-semibold text-white' : 'text-white/75'">
          <span class="grid size-6 place-items-center border text-xs" :class="i < step ? 'border-white bg-white text-ink-900' : i === step ? 'border-white' : 'border-white/50'">
            <Check v-if="i < step" :size="13" :stroke-width="3" />
            <template v-else>{{ i + 1 }}</template>
          </span>
          {{ s.title }}
        </li>
      </ol>
    </template>

    <!-- ============ VERIFICACIÓN DEL CORREO ============ -->
    <form v-if="verifying" novalidate @submit.prevent="verify">
      <MailCheck :size="34" :stroke-width="1.6" class="text-ink-900" />
      <p class="kicker mt-5">Último paso</p>
      <h1 ref="heading" tabindex="-1" class="mt-3 text-3xl font-semibold outline-none sm:text-4xl">Verifique su correo</h1>
      <FieldError v-if="notice" kind="success" class="mt-6">{{ notice }}</FieldError>
      <label class="mt-8 block max-w-xs">
        <span :class="label">Código de verificación</span>
        <input
          v-model="code"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="6"
          placeholder="000000"
          :class="input"
          class="text-center font-serif !text-2xl tracking-[0.5em]"
          @input="code = code.replace(/\D/g, '').slice(0, 6)"
        />
      </label>
      <FieldError v-if="error" class="mt-6">{{ error }}</FieldError>
      <div class="mt-8 flex flex-wrap gap-3">
        <button type="submit" class="btn-primary !min-h-12 !px-7" :disabled="loading">
          <LoaderCircle v-if="loading" :size="16" class="animate-spin" /> Verificar y continuar <ArrowRight v-if="!loading" :size="16" />
        </button>
        <button type="button" class="btn-outline !min-h-12" :disabled="resending" @click="resend">
          <RefreshCw :size="15" :class="resending ? 'animate-spin' : ''" /> Reenviar código
        </button>
      </div>
      <p class="mt-6 text-sm text-ink-600">
        ¿El correo es incorrecto?
        <button type="button" class="font-semibold text-ink-950 underline underline-offset-4" @click="changeEmail">Corregir correo</button>
      </p>
    </form>

    <!-- ============ FORMULARIO POR PASOS ============ -->
    <form v-else novalidate @submit.prevent="submit">
      <div class="flex items-center justify-between gap-4">
        <p class="kicker">Paso {{ step + 1 }} de {{ steps.length }}</p>
        <p class="text-sm text-ink-600">
          ¿Ya tiene cuenta?
          <RouterLink :to="{ name: 'login', query: nextPath ? { next: nextPath } : {} }" class="font-semibold text-ink-950 underline underline-offset-4">Iniciar sesión</RouterLink>
        </p>
      </div>
      <!-- Indicador de pasos -->
      <ol class="mt-4 grid grid-cols-4 gap-1.5" aria-hidden="true">
        <li v-for="(s, i) in steps" :key="s.title">
          <span class="block h-1" :class="i <= step ? 'bg-ink-900' : 'bg-ink-200'" />
          <span class="mt-2 block truncate text-[11px] font-semibold tracking-wider uppercase" :class="i <= step ? 'text-ink-900' : 'text-ink-500'">{{ s.short }}</span>
        </li>
      </ol>
      <h1 ref="heading" tabindex="-1" class="mt-8 text-3xl font-semibold outline-none">{{ steps[step].title }}</h1>

      <!-- Paso 1 -->
      <div v-show="step === 0" class="mt-8 grid gap-6 sm:grid-cols-2">
        <label class="block sm:col-span-2">
          <span :class="label">Nombre(s)</span>
          <input v-model="form.first_name" autocomplete="given-name" maxlength="100" autocapitalize="words" :class="input" />
        </label>
        <label class="block">
          <span :class="label">Apellido paterno</span>
          <input v-model="form.paternal_surname" autocomplete="family-name" maxlength="100" autocapitalize="words" :class="input" />
        </label>
        <label class="block">
          <span :class="label">Apellido materno</span>
          <input v-model="form.maternal_surname" autocomplete="additional-name" maxlength="100" autocapitalize="words" :class="input" />
        </label>
        <label class="block sm:col-span-2">
          <span class="flex justify-between">
            <span :class="label">CURP</span><span class="text-xs text-ink-500 tabular-nums">{{ form.curp.length }}/18</span>
          </span>
          <input v-model="form.curp" placeholder="XXXX000000XXXXXX00" autocapitalize="characters" spellcheck="false" :class="input" class="font-mono tracking-wider uppercase" @input="normalizeCurp" />
        </label>
        <div class="border-l-2 border-ink-400 bg-ink-50 px-4 py-3 sm:col-span-2">
          <p class="kicker">Nombre en la constancia</p>
          <p class="mt-1 min-h-7 font-serif text-lg font-semibold text-ink-950">
            {{ [form.first_name, form.paternal_surname, form.maternal_surname].map((s) => s.trim()).filter(Boolean).join(' ') || '—' }}
          </p>
        </div>
      </div>

      <!-- Paso 2 -->
      <div v-show="step === 1" class="mt-8 grid gap-6">
        <label class="block">
          <span :class="label">Correo electrónico personal</span>
          <input v-model="form.email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" :class="input" />
          <span class="mt-1.5 block text-xs text-ink-500">Recibirá un código de verificación en este correo.</span>
        </label>
        <div class="grid gap-6 sm:grid-cols-2">
          <label class="block">
            <span :class="label">Contraseña</span>
            <span class="relative block">
              <input v-model="form.password" :type="showPassword ? 'text' : 'password'" autocomplete="new-password" placeholder="Mínimo 8 caracteres" :class="input" class="pr-12" />
              <button type="button" class="absolute top-1/2 right-1.5 mt-1 grid size-10 -translate-y-1/2 place-items-center text-ink-500 hover:text-ink-950" :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'" @click="showPassword = !showPassword">
                <EyeOff v-if="showPassword" :size="18" /><Eye v-else :size="18" />
              </button>
            </span>
          </label>
          <label class="block">
            <span :class="label">Confirmar contraseña</span>
            <input v-model="form.confirm" :type="showPassword ? 'text' : 'password'" autocomplete="new-password" :class="input" />
          </label>
        </div>
      </div>

      <!-- Paso 3 -->
      <div v-show="step === 2" class="mt-8 grid gap-6 sm:grid-cols-2">
        <FieldError v-if="catalogError" class="sm:col-span-2">
          {{ catalogError }} <button type="button" class="underline" @click="loadCatalogs">Reintentar</button>
        </FieldError>
        <label class="block">
          <span :class="label">Estado</span>
          <select v-model="form.state_id" :class="input" :disabled="loadingCatalogs">
            <option :value="null" disabled>{{ loadingCatalogs ? 'Cargando…' : 'Seleccione' }}</option>
            <option v-for="o in cat.states" :key="o.id" :value="o.id">{{ o.name }}</option>
          </select>
        </label>
        <label class="block">
          <span :class="label">Municipio</span>
          <select v-model="form.municipality_id" :class="input" :disabled="!form.state_id || loadingMunicipalities">
            <option :value="null" disabled>{{ loadingMunicipalities ? 'Cargando…' : form.state_id ? 'Seleccione' : 'Primero elija el estado' }}</option>
            <option v-for="o in municipalities" :key="o.id" :value="o.id">{{ o.name }}</option>
          </select>
        </label>
        <template v-if="otherMunicipality">
          <label class="block">
            <span :class="label">Nombre del municipio</span>
            <input v-model="form.municipality_other" maxlength="150" placeholder="Escriba el municipio" :class="input" />
          </label>
          <label class="block">
            <span :class="label">Estado del municipio</span>
            <input v-model="form.municipality_other_state" maxlength="150" placeholder="Escriba el estado" :class="input" />
          </label>
        </template>
        <label class="block">
          <span :class="label">Género</span>
          <select v-model="form.gender_id" :class="input" :disabled="loadingCatalogs">
            <option :value="null" disabled>Seleccione</option>
            <option v-for="o in cat.genders" :key="o.id" :value="o.id">{{ o.name }}</option>
          </select>
        </label>
        <label v-if="otherGender" class="block">
          <span :class="label">¿Cómo se identifica?</span>
          <input v-model="form.gender_other" maxlength="100" :class="input" />
        </label>
        <label class="block">
          <span :class="label">Rango de edad</span>
          <select v-model="form.age_range_id" :class="input" :disabled="loadingCatalogs">
            <option :value="null" disabled>Seleccione</option>
            <option v-for="o in cat.ageRanges" :key="o.id" :value="o.id">{{ o.name }}</option>
          </select>
        </label>
        <label class="block">
          <span :class="label">Ocupación</span>
          <select v-model="form.occupation_id" :class="input" :disabled="loadingCatalogs">
            <option :value="null" disabled>Seleccione</option>
            <option v-for="o in cat.occupations" :key="o.id" :value="o.id">{{ o.name }}</option>
          </select>
        </label>
        <label v-if="otherOccupation" class="block">
          <span :class="label">Especifique su ocupación</span>
          <input v-model="form.occupation_other" maxlength="150" :class="input" />
        </label>
        <label class="block">
          <span :class="label">Institución o sector</span>
          <select v-model="form.sector_id" :class="input" :disabled="loadingCatalogs">
            <option :value="null" disabled>Seleccione</option>
            <option v-for="o in cat.sectors" :key="o.id" :value="o.id">{{ o.name }}</option>
          </select>
        </label>
        <label class="block">
          <span :class="label">Grado de estudios</span>
          <select v-model="form.education_level_id" :class="input" :disabled="loadingCatalogs">
            <option :value="null" disabled>Seleccione</option>
            <option v-for="o in cat.education" :key="o.id" :value="o.id">{{ o.name }}</option>
          </select>
        </label>
      </div>

      <!-- Paso 4 -->
      <div v-show="step === 3" class="mt-8">
        <p class="text-sm leading-6 text-ink-600">Esta información es estadística y ayuda a la Fiscalía a medir el alcance de sus programas de capacitación.</p>
        <fieldset v-for="f in yesNoFields" :key="f.key" class="mt-6 border-t border-ink-200 pt-5">
          <legend class="float-left mb-3 w-full font-semibold text-ink-900">{{ f.label }}</legend>
          <div class="flex flex-wrap gap-3">
            <label
              v-for="o in cat.yesNo"
              :key="o.id"
              class="flex min-h-11 cursor-pointer items-center gap-3 rounded-[3px] border px-4 text-sm font-semibold transition"
              :class="form[f.key] === o.id ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-300 text-ink-800 hover:border-ink-900'"
            >
              <input v-model="form[f.key]" type="radio" :name="f.key" :value="o.id" class="sr-only" />
              <span class="grid size-4 place-items-center rounded-full border" :class="form[f.key] === o.id ? 'border-white' : 'border-ink-400'">
                <span v-if="form[f.key] === o.id" class="size-2 rounded-full bg-white" />
              </span>
              {{ o.name }}
            </label>
          </div>
        </fieldset>
      </div>

      <FieldError v-if="error" class="mt-6">{{ error }}</FieldError>

      <div class="mt-10 flex flex-col-reverse gap-3 border-t border-ink-200 pt-6 sm:flex-row sm:justify-between">
        <button v-if="step > 0" type="button" class="btn-ghost" @click="back"><ArrowLeft :size="16" /> Anterior</button>
        <span v-else />
        <button type="submit" class="btn-primary !min-h-12 !px-7" :disabled="loading || (step === 2 && loadingCatalogs)">
          <LoaderCircle v-if="loading" :size="16" class="animate-spin" />
          {{ step < steps.length - 1 ? 'Continuar' : loading ? 'Creando cuenta…' : 'Crear cuenta' }}
          <ArrowRight v-if="!loading" :size="16" />
        </button>
      </div>
    </form>
  </AuthShell>
</template>
