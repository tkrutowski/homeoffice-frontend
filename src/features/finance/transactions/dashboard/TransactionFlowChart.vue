<script setup lang="ts">
  /**
   * Analiza: jeden wykres przychodów i wydatków w kolejnych przedziałach (Dni / Tygodnie / Miesiące).
   * Podpowiedź słupka: przychody, wydatki, bilans przedziału i bilans narastająco od początku okresu.
   */
  import { computed } from 'vue';
  import { UtilsService } from '@/service/UtilsService';
  import { useTheme } from '@/composables/useTheme';
  import type { ChartGranularity, FlowBucketData } from '@/features/finance/transactions/dashboardTypes';

  const props = defineProps<{ data: FlowBucketData; loading?: boolean }>();
  const granularity = defineModel<ChartGranularity>('granularity', { required: true });

  const { isDark } = useTheme();

  const GRANULARITY_OPTIONS = [
    { label: 'Dni', value: 'day' as const },
    { label: 'Tygodnie', value: 'week' as const },
    { label: 'Miesiące', value: 'month' as const },
  ];

  const colors = computed(() =>
    isDark.value
      ? { income: '#10b981', expense: '#f97316', grid: '#27272a', text: '#a1a1aa' }
      : { income: '#047857', expense: '#f97316', grid: '#e4e4e7', text: '#52525b' }
  );

  const hasData = computed(() => props.data.income.some(v => v > 0) || props.data.expenses.some(v => v > 0));

  const money = (n: number) => UtilsService.formatCurrency(n) ?? '';
  const signedMoney = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${money(Math.abs(n))}`;

  const chartData = computed(() => ({
    labels: props.data.labels,
    datasets: [
      {
        label: 'Przychody',
        data: props.data.income,
        backgroundColor: colors.value.income,
        borderRadius: 4,
        maxBarThickness: 28,
      },
      {
        label: 'Wydatki',
        data: props.data.expenses,
        backgroundColor: colors.value.expense,
        borderRadius: 4,
        maxBarThickness: 28,
      },
    ],
  }));

  const chartOptions = computed(() => ({
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index' as const, intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx: { dataset: { label?: string }; parsed: { y: number } }) =>
            `${ctx.dataset.label}: ${money(ctx.parsed.y)}`,
          footer: (items: { dataIndex: number }[]) => {
            const i = items[0]?.dataIndex;
            if (i === undefined) return '';
            const net = props.data.income[i] - props.data.expenses[i];
            return [`Bilans: ${signedMoney(net)}`, `Narastająco: ${signedMoney(props.data.cumulative[i])}`];
          },
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: colors.value.text, maxRotation: 0, autoSkip: true } },
      y: {
        beginAtZero: true,
        grid: { color: colors.value.grid },
        ticks: {
          color: colors.value.text,
          callback: (value: number | string) => {
            const n = Number(value);
            return Number.isNaN(n) ? value : money(n);
          },
        },
      },
    },
  }));
</script>

<template>
  <section
    class="flex min-w-0 flex-col gap-3 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="m-0 text-base font-bold text-surface-900 dark:text-surface-0">Przychody i wydatki</h2>
      <SelectButton
        v-model="granularity"
        :options="GRANULARITY_OPTIONS"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        size="small"
      />
    </div>
    <Skeleton v-if="loading" height="16rem" />
    <p
      v-else-if="!hasData"
      class="m-0 flex h-64 items-center justify-center text-sm text-surface-600 dark:text-surface-400"
    >
      Brak transakcji w wybranym okresie
    </p>
    <div v-else class="relative min-h-64 flex-1 md:min-h-72">
      <Chart type="bar" :data="chartData" :options="chartOptions" class="h-full w-full" />
    </div>
    <div class="flex flex-wrap gap-4 text-xs text-surface-600 dark:text-surface-400">
      <span class="flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-sm" :style="{ backgroundColor: colors.income }" />Przychody
      </span>
      <span class="flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-sm" :style="{ backgroundColor: colors.expense }" />Wydatki
      </span>
      <span class="ml-auto">Bilans i bilans narastająco - w podpowiedzi słupka</span>
    </div>
  </section>
</template>
