<script setup lang="ts">
  /**
   * Karta „Do sprawdzenia” (jeden wiersz naraz): opis, kwota i dzień, powody (bez kategorii / „Inne” / błąd zapisu),
   * pola w slocie. Stopka: „Pomiń - nie importuj” + „Dalej →”, a dla niezapisanego „Nie importuj” + „Ponów”.
   */
  import { computed } from 'vue';
  import { formatSignedMoney, longImportDate } from '@/features/finance/transactions/import/importRows';

  const props = defineProps<{
    heading: string;
    title: string;
    subtitle?: string;
    amount: number;
    date: string;
    position: number;
    total: number;
    issues: string[];
    error?: string | null;
    /** Brak blokujący „Dalej” (np. „Wybierz kategorię.”) - pokazywany po kliknięciu. */
    blocking?: string | null;
    showBlocking?: boolean;
    saving?: boolean;
  }>();
  const emit = defineEmits<{ skip: []; next: []; retry: []; prev: [] }>();

  const dots = computed(() => Math.min(props.total, 8));
</script>

<template>
  <section
    class="overflow-hidden rounded-2xl border-2 bg-surface-0 dark:bg-surface-900"
    :class="error ? 'border-red-600 dark:border-red-500' : 'border-primary'"
    :aria-label="heading"
  >
    <div class="flex items-center gap-3 border-b border-surface-100 px-4 py-2.5 dark:border-surface-800">
      <h2
        class="m-0 text-sm font-bold"
        :class="error ? 'text-red-700 dark:text-red-400' : 'text-primary-800 dark:text-primary-300'"
      >
        {{ heading }} · {{ position }} z {{ total }}
      </h2>
      <span class="flex-1" />
      <span v-if="total > 1" class="hidden items-center gap-1 sm:flex" aria-hidden="true">
        <span
          v-for="n in dots"
          :key="n"
          class="h-1.5 w-5 rounded-full"
          :class="n === Math.min(position, dots) ? 'bg-primary' : 'bg-surface-200 dark:bg-surface-700'"
        />
      </span>
      <Button
        v-if="position > 1"
        icon="pi pi-chevron-left"
        text
        rounded
        size="small"
        severity="secondary"
        aria-label="Poprzedni"
        @click="emit('prev')"
      />
    </div>

    <div class="flex items-start justify-between gap-4 px-4 pt-3">
      <div class="flex min-w-0 flex-col gap-1">
        <span class="text-base font-bold text-surface-900 sm:text-lg dark:text-surface-0">{{ title }}</span>
        <span v-if="subtitle" class="text-sm text-surface-600 dark:text-surface-400">{{ subtitle }}</span>
        <span v-if="issues.length && !error" class="flex flex-wrap gap-1.5 pt-0.5">
          <span
            v-for="issue in issues"
            :key="issue"
            class="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
          >
            {{ issue }}
          </span>
        </span>
      </div>
      <span class="flex shrink-0 flex-col items-end">
        <span
          class="text-lg font-bold tabular-nums sm:text-2xl"
          :class="amount > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-surface-900 dark:text-surface-0'"
        >
          {{ formatSignedMoney(amount) }}
        </span>
        <span class="text-xs font-semibold text-surface-700 sm:text-sm dark:text-surface-300">
          {{ longImportDate(date) }}
        </span>
      </span>
    </div>

    <Message v-if="error" severity="error" class="mx-4 mt-3" :closable="false"> Nie zapisano: {{ error }} </Message>

    <div class="px-4 py-3">
      <slot />
      <small v-if="showBlocking && blocking" class="mt-2 block text-xs font-semibold text-red-700 dark:text-red-400">
        {{ blocking }}
      </small>
    </div>

    <div
      class="flex items-center gap-2 border-t border-surface-200 bg-surface-50 px-4 py-2.5 dark:border-surface-700 dark:bg-surface-800/50"
    >
      <Button
        :label="error ? 'Nie importuj' : 'Pomiń - nie importuj'"
        text
        severity="secondary"
        @click="emit('skip')"
      />
      <span class="flex-1" />
      <Button v-if="error" label="Ponów" icon="pi pi-refresh" :loading="saving" @click="emit('retry')" />
      <Button v-else label="Dalej" icon="pi pi-arrow-right" icon-pos="right" @click="emit('next')" />
    </div>
  </section>
</template>
