<script setup lang="ts">
  import { computed } from 'vue';
  import { UtilsService } from '@/service/UtilsService';
  import { TranslationService } from '@/service/TranslationService';
  import type { Payment } from '@/features/finance/payments/types';
  import { collectMonthInstallments } from '@/features/finance/payments/monthPayments';

  /**
   * „Rok w skrócie” obok widoku miesiąca: dla każdego miesiąca pasek udziału zapłaconych i po terminie oraz suma rat.
   * Kliknięcie wybiera miesiąc (`select`); „Widok roku” - `showYear`.
   */
  const props = defineProps<{
    payments: Payment[];
    year: number;
    /** Wybrany miesiąc (0-11). */
    month: number;
    /** Czy jest przełącznik na widok roku (tylko od lg). */
    canShowYear: boolean;
  }>();
  const emit = defineEmits<{ (e: 'select', month: number): void; (e: 'showYear'): void }>();

  const today = new Date();
  const months = computed(() =>
    Array.from({ length: 12 }, (_, month) => {
      const items = collectMonthInstallments(props.payments, props.year, month, today);
      const total = items.reduce((sum, item) => sum + item.amount, 0);
      const paid = items.filter(item => item.state === 'paid').reduce((sum, item) => sum + item.amount, 0);
      const overdue = items.filter(item => item.state === 'overdue').reduce((sum, item) => sum + item.amount, 0);
      return {
        month,
        label: TranslationService.translateMonth(month + 1).slice(0, 3),
        fullLabel: TranslationService.translateMonth(month + 1),
        total,
        paidPercent: total > 0 ? (paid / total) * 100 : 0,
        overduePercent: total > 0 ? (overdue / total) * 100 : 0,
        isCurrent: props.year === today.getFullYear() && month === today.getMonth(),
      };
    })
  );
  const yearTotal = computed(() => months.value.reduce((sum, m) => sum + m.total, 0));
</script>

<template>
  <section
    class="flex flex-col gap-3 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900"
    aria-labelledby="year-months-title"
  >
    <div class="flex items-baseline justify-between gap-3">
      <h2 id="year-months-title" class="m-0 text-base font-bold text-surface-900 dark:text-surface-0">
        Rok {{ year }} w skrócie
      </h2>
      <button
        v-if="canShowYear"
        type="button"
        class="text-sm font-semibold text-primary hover:underline"
        @click="emit('showYear')"
      >
        Widok roku
      </button>
    </div>

    <div class="flex flex-col gap-0.5">
      <button
        v-for="m in months"
        :key="m.month"
        type="button"
        class="flex min-h-9 items-center gap-2.5 rounded-lg px-2 text-left transition-colors hover:bg-surface-100 dark:hover:bg-surface-800"
        :class="m.month === month ? 'bg-primary/10 ring-1 ring-primary/40 hover:bg-primary/15!' : ''"
        :aria-pressed="m.month === month"
        :aria-label="`${m.fullLabel}: ${UtilsService.formatCurrency(m.total)}`"
        @click="emit('select', m.month)"
      >
        <span
          class="w-9 shrink-0 text-xs font-semibold"
          :class="m.isCurrent ? 'text-primary' : 'text-surface-700 dark:text-surface-300'"
        >
          {{ m.label }}
        </span>
        <span
          class="flex h-2.5 flex-1 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-700"
          aria-hidden="true"
        >
          <span class="h-full bg-green-600 dark:bg-green-500" :style="{ width: `${m.paidPercent}%` }" />
          <span class="h-full bg-red-600 dark:bg-red-500" :style="{ width: `${m.overduePercent}%` }" />
        </span>
        <span class="w-24 shrink-0 text-right text-xs tabular-nums text-surface-700 dark:text-surface-300">
          {{ m.total > 0 ? UtilsService.formatCurrency(m.total) : '—' }}
        </span>
      </button>
    </div>

    <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-surface-600 dark:text-surface-400">
      <span class="flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-sm bg-green-600 dark:bg-green-500" aria-hidden="true" />Zapłacone
      </span>
      <span class="flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-sm bg-red-600 dark:bg-red-500" aria-hidden="true" />Po terminie
      </span>
      <span class="flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-sm bg-surface-200 dark:bg-surface-700" aria-hidden="true" />Do zapłaty
      </span>
      <span class="ml-auto font-semibold tabular-nums text-surface-900 dark:text-surface-0">
        {{ UtilsService.formatCurrency(yearTotal) }}
      </span>
    </div>
  </section>
</template>
