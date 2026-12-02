<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { House, BookOpenText, LayoutList, UserRound } from '@lucide/vue';
import { useSession } from '../lib/store';
import { useCurrentCourse } from '../composables/useCurrentCourse';

const route = useRoute();
const session = useSession();
const { course } = useCurrentCourse();

const tabs = computed(() => [
  { label: 'Inicio', icon: House, to: { name: 'home' }, active: route.name === 'home' },
  {
    label: 'Temario',
    icon: BookOpenText,
    to: { name: 'course', params: { courseId: course.value.id } },
    active: route.name === 'course',
  },
  {
    label: 'Módulos',
    icon: LayoutList,
    to: { name: 'modules', params: { courseId: course.value.id } },
    active: ['modules', 'player', 'result'].includes(String(route.name)),
  },
  {
    label: session.participant.value ? session.participant.value.first_name : 'Ingresar',
    icon: UserRound,
    to: { name: 'login' },
    active: route.name === 'login',
  },
]);
</script>

<template>
  <nav
    class="print:hidden pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-ink-200 bg-white/95 backdrop-blur-lg md:hidden"
    aria-label="Navegación móvil"
  >
    <ul class="grid grid-cols-4">
      <li v-for="tab in tabs" :key="tab.label">
        <RouterLink
          :to="tab.to"
          class="flex flex-col items-center gap-1 pt-2.5 pb-1 text-[11px] font-medium transition"
          :class="tab.active ? 'text-accent-700' : 'text-ink-500'"
          :aria-current="tab.active ? 'page' : undefined"
        >
          <span class="grid h-7 w-12 place-items-center rounded-full transition" :class="tab.active ? 'bg-accent-50' : ''">
            <component :is="tab.icon" :size="20" :stroke-width="tab.active ? 2.4 : 2" />
          </span>
          <span class="max-w-20 truncate">{{ tab.label }}</span>
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>
