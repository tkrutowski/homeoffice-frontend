<script setup lang="ts">
  import { ref, watch } from 'vue';

  /** Zdjęcie urządzenia albo ikona zastępcza (brak adresu / nie da się wczytać). Rozmiar nadaje rodzic. */
  const props = defineProps<{ src?: string; alt: string }>();

  const failed = ref(false);
  watch(
    () => props.src,
    () => (failed.value = false)
  );
</script>

<template>
  <span class="flex shrink-0 items-center justify-center overflow-hidden bg-surface-100 dark:bg-surface-800">
    <img v-if="src && !failed" :src="src" :alt="alt" class="h-full w-full object-contain" @error="failed = true" />
    <i v-else class="pi pi-image text-xl text-surface-400 dark:text-surface-500" aria-hidden="true" />
  </span>
</template>
