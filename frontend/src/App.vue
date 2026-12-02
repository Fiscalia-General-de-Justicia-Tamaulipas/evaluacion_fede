<script setup lang="ts">
import { computed } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import AppHeader from './components/AppHeader.vue';
import AppFooter from './components/AppFooter.vue';
import MobileTabBar from './components/MobileTabBar.vue';

const route = useRoute();
const focus = computed(() => !!route.meta.focus);
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <a href="#contenido" class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">
      Saltar al contenido
    </a>
    <AppHeader :focus="focus" />
    <main id="contenido" class="flex-1">
      <RouterView v-slot="{ Component }">
        <Transition name="page" mode="out-in">
          <component :is="Component" :key="route.path" />
        </Transition>
      </RouterView>
    </main>
    <AppFooter v-if="!focus" class="mb-[68px] md:mb-0" />
    <MobileTabBar v-if="!focus" />
  </div>
</template>
