<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { House, BookOpenText, LayoutList, Library, UserRound } from '@lucide/vue';
import { useAuth } from '../lib/auth';
import { useCurrentCourse } from '../composables/useCurrentCourse';
import { singleCourse } from '../data/catalog';

const route = useRoute();
const auth = useAuth();
const { course } = useCurrentCourse();

const tabs = computed(() => {
  const inCourse = !!route.params.courseId;
  const list = [{ label: 'Inicio', icon: House, to: { name: 'home' } as object, active: route.name === 'home' }];
  // Con varios cursos, la barra ofrece el catálogo y, dentro de un curso, sus módulos.
  if (!singleCourse) list.push({ label: 'Cursos', icon: Library, to: { name: 'catalog' }, active: route.name === 'catalog' || route.name === 'course' });
  if (singleCourse) list.push({ label: 'Temario', icon: BookOpenText, to: { name: 'course', params: { courseId: course.value.id } }, active: route.name === 'course' });
  if (singleCourse || inCourse)
    list.push({
      label: 'Módulos',
      icon: LayoutList,
      to: { name: 'modules', params: { courseId: course.value.id } },
      active: ['modules', 'player', 'result'].includes(String(route.name)),
    });
  list.push({
    label: auth.user.value ? auth.user.value.first_name : 'Ingresar',
    icon: UserRound,
    to: { name: 'login' },
    active: ['login', 'register', 'recovery'].includes(String(route.name)),
  });
  return list;
});
</script>

<template>
  <nav class="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-ink-200 bg-white md:hidden print:hidden" aria-label="Navegación móvil">
    <ul class="grid" :style="{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }">
      <li v-for="tab in tabs" :key="tab.label">
        <RouterLink
          :to="tab.to"
          class="relative flex flex-col items-center gap-1 pt-3 pb-1 text-[11px] font-semibold tracking-wide transition"
          :class="tab.active ? 'text-ink-950' : 'text-ink-500'"
          :aria-current="tab.active ? 'page' : undefined"
        >
          <span v-if="tab.active" class="absolute inset-x-6 top-0 h-[2px] bg-ink-900" />
          <component :is="tab.icon" :size="20" :stroke-width="tab.active ? 2.2 : 1.8" />
          <span class="max-w-20 truncate">{{ tab.label }}</span>
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>
