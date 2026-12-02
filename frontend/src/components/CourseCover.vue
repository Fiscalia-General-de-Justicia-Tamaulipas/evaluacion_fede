<script setup lang="ts">
import SealMark from './SealMark.vue';

/**
 * Portada sobria: bloque carbón con trama fina y el escudo como marca de agua.
 * Si el curso define `cover`, se muestra la foto en blanco y negro.
 */
defineProps<{ cover?: string }>();
</script>

<template>
  <div class="relative isolate overflow-hidden bg-ink-900 text-white">
    <img v-if="cover" :src="cover" alt="" class="absolute inset-0 -z-10 size-full object-cover opacity-50 grayscale" />
    <div class="bg-facets absolute inset-0 -z-10" />
    <SealMark class="logo-invert absolute -right-[12%] -bottom-[22%] -z-10 h-[125%] opacity-[0.07]" />
    <slot />
  </div>
</template>
