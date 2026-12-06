<script setup lang="ts">
  /** Cienki pasek w miejscu grupy ukrytej kafelkiem: „Gotowe do zapisu · 10 ukryte · Pokaż”. */
  defineProps<{ label: string; count: number }>();
  const emit = defineEmits<{ show: [] }>();
</script>

<template>
  <button
    type="button"
    class="flex items-center gap-2.5 rounded-xl border border-dashed border-surface-400 px-4 py-3 text-left text-sm text-surface-600 hover:bg-surface-100 dark:border-surface-600 dark:text-surface-400 dark:hover:bg-surface-800"
    @click="emit('show')"
  >
    <i class="pi pi-eye-slash" aria-hidden="true" />
    <b class="text-surface-800 dark:text-surface-200">{{ label }} · {{ count }}</b>
    ukryte
    <span class="flex-1" />
    <span class="font-semibold text-primary">Pokaż</span>
  </button>
</template>
