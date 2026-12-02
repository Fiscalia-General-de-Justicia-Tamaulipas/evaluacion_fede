<script setup lang="ts">
import { ExternalLink, FileText } from '@lucide/vue';
import type { SupportDocument } from '../data/catalog';

/** Material de consulta (PDF). Se abre en una pestaña nueva con el visor del navegador. */
defineProps<{ documents: SupportDocument[]; columns?: boolean }>();
</script>

<template>
  <ul class="grid border-t border-l border-ink-200" :class="columns ? 'sm:grid-cols-2' : ''">
    <li v-for="d in documents" :key="d.url" class="border-r border-b border-ink-200">
      <a :href="encodeURI(d.url)" target="_blank" rel="noopener" class="group flex h-full items-center gap-4 p-4 transition hover:bg-ink-50">
        <span class="grid h-12 w-10 shrink-0 place-items-center border border-ink-300 bg-white text-ink-700 group-hover:border-ink-900">
          <FileText :size="18" :stroke-width="1.6" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block text-sm leading-5 font-semibold text-ink-950">{{ d.title }}</span>
          <span class="mt-0.5 block text-xs text-ink-500">PDF · se abre en otra pestaña</span>
        </span>
        <ExternalLink :size="15" class="shrink-0 text-ink-500 group-hover:text-ink-950" />
      </a>
    </li>
  </ul>
</template>
