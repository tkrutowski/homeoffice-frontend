<script setup lang="ts">
  import type { FinancePersonOption } from '@/features/finance/_shared/useFinancePerson';

  /** Wybór osoby w widokach Finansów (tylko przy uprawnieniach do danych wszystkich - patrz `useFinancePerson`). */
  defineProps<{
    options: FinancePersonOption[];
    selected: number | null;
  }>();
  const emit = defineEmits<{ (e: 'select', id: number): void }>();
</script>

<template>
  <div role="group" aria-label="Osoba" class="flex flex-wrap gap-1.5">
    <button
      v-for="option in options"
      :key="option.id"
      type="button"
      :aria-pressed="selected === option.id"
      class="inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm transition-colors"
      :class="
        selected === option.id
          ? 'border-primary bg-primary/10 font-semibold text-primary'
          : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300 dark:hover:border-surface-500'
      "
      @click="emit('select', option.id)"
    >
      {{ option.label }}
    </button>
  </div>
</template>
