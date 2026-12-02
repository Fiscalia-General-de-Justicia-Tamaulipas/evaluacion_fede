<script setup lang="ts">
import SealMark from '../SealMark.vue';

/** Marco común de las pantallas de cuenta: panel institucional + formulario. */
defineProps<{ title: string; text?: string; wide?: boolean }>();
</script>

<template>
  <section class="relative isolate bg-paper px-4 py-10 sm:px-6 md:py-16">
    <div class="bg-facets-gray absolute inset-0 -z-10" />
    <div
      class="mx-auto grid grid-cols-[minmax(0,1fr)] border border-ink-200 bg-white shadow-doc"
      :class="wide ? 'max-w-6xl lg:grid-cols-[0.7fr_1.3fr]' : 'max-w-5xl lg:grid-cols-[0.9fr_1.1fr]'"
    >
      <aside class="relative isolate hidden flex-col justify-between overflow-hidden bg-ink-900 p-10 text-white lg:flex">
        <div class="bg-facets absolute inset-0 -z-10" />
        <SealMark class="logo-invert absolute -right-[30%] -bottom-[10%] -z-10 h-[75%] opacity-[0.08]" />
        <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="logo-invert h-14 w-auto self-start" />
        <div>
          <span class="block h-[3px] w-12 bg-white/60" />
          <h2 class="mt-6 font-serif text-3xl leading-snug font-semibold !text-white">{{ title }}</h2>
          <p v-if="text" class="mt-4 leading-7 text-white/85">{{ text }}</p>
          <slot name="aside" />
        </div>
      </aside>
      <div class="min-w-0 p-7 sm:p-12">
        <img src="/logo_fede.png" alt="FEDE Tamaulipas" class="mb-8 h-12 w-auto lg:hidden" />
        <slot />
      </div>
    </div>
  </section>
</template>
