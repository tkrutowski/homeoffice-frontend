<script setup lang="ts">
  import { computed } from 'vue';
  import { UtilsService } from '@/service/UtilsService';
  import type { MonthInstallmentsSummary } from '@/features/finance/payments/monthPayments';

  /** Kafelki miesiąca (Tablica, Płatności): do zapłaty, opłacono X z Y, po terminie, najbliższy termin. */
  const props = withDefaults(
    defineProps<{
      summary: MonthInstallmentsSummary;
      loading?: boolean;
      /** Etykieta pierwszego kafelka, np. „Do zapłaty w tym miesiącu”. */
      toPayLabel?: string;
    }>(),
    { loading: false, toPayLabel: 'Do zapłaty w tym miesiącu' }
  );

  const paidPercent = computed(() =>
    props.summary.total > 0 ? Math.round((props.summary.paidCount / props.summary.total) * 100) : 0
  );
  const hasOverdue = computed(() => props.summary.overdueCount > 0);

  const shortDate = (date: Date) => date.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
  const positionsLabel = (n: number) => (n === 1 ? '1 pozycja' : n > 1 && n < 5 ? `${n} pozycje` : `${n} pozycji`);

  const tileClass =
    'flex min-w-0 flex-col gap-1.5 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900';
  const labelClass = 'text-sm font-medium text-surface-600 dark:text-surface-400';
  const valueClass = 'text-2xl font-bold tabular-nums text-surface-900 dark:text-surface-0 md:text-[26px]';
  const hintClass = 'text-xs text-surface-600 dark:text-surface-400';
</script>

<template>
  <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
    <template v-if="loading">
      <div v-for="n in 4" :key="n" :class="tileClass">
        <Skeleton width="60%" height="0.9rem" />
        <Skeleton width="80%" height="1.8rem" />
        <Skeleton width="50%" height="0.75rem" />
      </div>
    </template>
    <template v-else>
      <div :class="tileClass">
        <span :class="labelClass">{{ toPayLabel }}</span>
        <span :class="valueClass">{{ UtilsService.formatCurrency(summary.toPayAmount) }}</span>
        <span :class="hintClass">
          {{
            summary.toPayCount > 0
              ? positionsLabel(summary.toPayCount)
              : summary.total > 0
                ? 'wszystko zapłacone'
                : 'brak rat'
          }}
        </span>
      </div>
      <div :class="tileClass">
        <span :class="labelClass">Opłacono</span>
        <span :class="valueClass">{{ summary.paidCount }} z {{ summary.total }}</span>
        <div
          class="h-1.5 overflow-hidden rounded-full bg-surface-200 dark:bg-surface-700"
          role="progressbar"
          aria-label="Opłacone raty"
          :aria-valuenow="paidPercent"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <div class="h-full rounded-full bg-green-600 dark:bg-green-500" :style="{ width: `${paidPercent}%` }" />
        </div>
        <span :class="hintClass">{{ UtilsService.formatCurrency(summary.paidAmount) }} zapłacone</span>
      </div>
      <div
        :class="
          hasOverdue
            ? 'flex min-w-0 flex-col gap-1.5 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/40'
            : tileClass
        "
      >
        <span
          class="text-sm font-medium"
          :class="hasOverdue ? 'text-red-700 dark:text-red-300' : 'text-surface-600 dark:text-surface-400'"
        >
          Po terminie
        </span>
        <span :class="[valueClass, hasOverdue ? 'text-red-600! dark:text-red-400!' : '']">
          {{ UtilsService.formatCurrency(summary.overdueAmount) }}
        </span>
        <span
          class="text-xs"
          :class="hasOverdue ? 'text-red-700 dark:text-red-300' : 'text-surface-600 dark:text-surface-400'"
        >
          {{ hasOverdue ? positionsLabel(summary.overdueCount) : 'brak zaległości' }}
        </span>
      </div>
      <div :class="tileClass">
        <span :class="labelClass">Najbliższy termin</span>
        <template v-if="summary.next">
          <span :class="valueClass">{{ shortDate(summary.next.deadline) }}</span>
          <span :class="hintClass" class="truncate">
            {{ summary.next.payment.name }} · {{ UtilsService.formatCurrency(summary.next.amount) }}
          </span>
        </template>
        <template v-else>
          <span :class="valueClass">—</span>
          <span :class="hintClass">brak niezapłaconych w terminie</span>
        </template>
      </div>
    </template>
  </div>
</template>
