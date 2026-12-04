<script setup lang="ts">
  import type { RouteLocationRaw } from 'vue-router';

  /** Szybka akcja w stopce `ModuleCard` (link w kształcie przycisku, 44 px). `primary` = obrys w kolorze primary. */
  defineProps<{
    to: RouteLocationRaw;
    label: string;
    icon?: string;
    primary?: boolean;
  }>();
</script>

<template>
  <router-link
    :to="to"
    class="flex h-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm transition-colors"
    :class="
      primary
        ? 'border-primary font-semibold text-primary hover:bg-primary/10'
        : 'border-surface-300 text-surface-700 hover:bg-surface-100 dark:border-surface-600 dark:text-surface-200 dark:hover:bg-surface-800'
    "
  >
    <i v-if="icon" :class="`pi ${icon} text-xs`" aria-hidden="true" />
    {{ label }}
  </router-link>
</template>
