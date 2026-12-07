<script setup lang="ts">
  /** Ramka sekcji na tablicy Urządzeń: tytuł, opcjonalna treść z prawej (`#aside`) i zawartość. */
  defineProps<{ title: string }>();
</script>

<template>
  <section
    class="flex min-w-0 flex-col gap-3 rounded-xl border border-surface-200 bg-surface-0 px-4 py-4 md:px-5 dark:border-surface-700 dark:bg-surface-900"
  >
    <div class="flex flex-wrap items-center gap-2">
      <h2 class="flex-1 text-[17px] font-bold text-surface-900 dark:text-surface-0">{{ title }}</h2>
      <slot name="aside" />
    </div>
    <slot />
  </section>
</template>
