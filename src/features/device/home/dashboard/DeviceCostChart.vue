<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { useRouter } from 'vue-router';
  import { UtilsService } from '@/service/UtilsService';
  import { useTheme } from '@/composables/useTheme';
  import DashboardSection from '@/features/device/home/dashboard/DashboardSection.vue';
  import type { DeviceChartData } from '@/features/device/home/dashboardTypes';

  /** Zakupy w czasie wg kategorii: słupki skumulowane (domyślnie) albo linie; pigułki włączają kategorie. */
  const props = defineProps<{
    chartData: DeviceChartData;
    loading?: boolean;
  }>();

  type ChartKind = 'bar' | 'line';
  const STORAGE_KEY = 'deviceChartType';
  const kind = ref<ChartKind>(localStorage.getItem(STORAGE_KEY) === 'line' ? 'line' : 'bar');
  watch(kind, value => localStorage.setItem(STORAGE_KEY, value));
  const kindOptions = [
    { label: 'Słupki', value: 'bar' },
    { label: 'Linie', value: 'line' },
  ];

  const hidden = ref<Set<string>>(new Set());

  function toggle(label: string) {
    const next = new Set(hidden.value);
    if (next.has(label)) next.delete(label);
    // Ostatniej widocznej kategorii nie da się wyłączyć.
    else if (props.chartData.categoryTotals.length - next.size > 1) next.add(label);
    hidden.value = next;
  }

  const { isDark } = useTheme();
  const router = useRouter();

  /** Klik w rok → spis urządzeń kupionych w tym roku. */
  function openYear(_event: unknown, elements: { index: number }[]) {
    const year = props.chartData.labels[elements[0]?.index ?? -1];
    if (year) void router.push({ name: 'Devices', query: { year } });
  }

  const data = computed(() => ({
    labels: props.chartData.labels,
    datasets: props.chartData.datasets
      .filter(ds => !hidden.value.has(ds.label))
      .map(ds => ({
        ...ds,
        // Słupki pełnym kolorem, linie bez wygładzania (wygładzone schodziły poniżej zera).
        backgroundColor: kind.value === 'bar' ? ds.borderColor : ds.backgroundColor,
        borderWidth: kind.value === 'bar' ? 0 : 2,
        tension: 0,
      })),
  }));

  const options = computed(() => {
    const textColor = isDark.value ? '#a1a1aa' : '#52525b';
    const gridColor = isDark.value ? 'rgba(161, 161, 170, 0.18)' : 'rgba(161, 161, 170, 0.25)';
    const stacked = kind.value === 'bar';
    return {
      responsive: true,
      maintainAspectRatio: false,
      onClick: openYear,
      interaction: { mode: 'index' as const, intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          filter: (item: { parsed: { y: number } }) => item.parsed.y > 0,
          callbacks: {
            title: (items: { label?: string; parsed: { y: number } }[]) =>
              items.length
                ? `${items[0].label} · ${UtilsService.formatCurrency(items.reduce((sum, i) => sum + i.parsed.y, 0))}`
                : '',
            label: (context: { dataset: { label?: string }; parsed: { y: number } }) =>
              `${context.dataset.label}: ${UtilsService.formatCurrency(context.parsed.y)}`,
          },
        },
      },
      scales: {
        x: { stacked, grid: { display: false }, ticks: { color: textColor } },
        y: {
          stacked,
          beginAtZero: true,
          grid: { color: gridColor },
          ticks: {
            color: textColor,
            callback: (value: number | string) => {
              const n = Number(value);
              return n >= 1000 ? `${(n / 1000).toLocaleString('pl-PL')} tys.` : `${n}`;
            },
          },
        },
      },
    };
  });
</script>

<template>
  <DashboardSection title="Zakupy w czasie wg kategorii">
    <template #aside>
      <SelectButton
        v-model="kind"
        :options="kindOptions"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        size="small"
        aria-label="Rodzaj wykresu"
      />
    </template>

    <Skeleton v-if="loading" height="18rem" />
    <template v-else-if="chartData.datasets.length">
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="pill in chartData.categoryTotals"
          :key="pill.label"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs"
          :class="
            hidden.has(pill.label)
              ? 'border-dashed border-surface-300 text-surface-500 dark:border-surface-600'
              : 'border-surface-300 text-surface-900 dark:border-surface-600 dark:text-surface-0'
          "
          :aria-pressed="!hidden.has(pill.label)"
          @click="toggle(pill.label)"
        >
          <span
            class="h-2 w-2 shrink-0 rounded-full"
            :style="{ backgroundColor: hidden.has(pill.label) ? 'var(--p-surface-400)' : pill.color }"
          />
          <span :class="hidden.has(pill.label) ? 'line-through' : 'font-medium'">{{ pill.label }}</span>
          <span class="tabular-nums text-surface-600 dark:text-surface-400">{{
            UtilsService.formatCurrency(pill.total)
          }}</span>
        </button>
      </div>
      <Chart :key="`${kind}-${isDark}`" :type="kind" :data="data" :options="options" class="h-64 w-full md:h-72" />
      <p class="text-xs text-surface-600 dark:text-surface-400">
        Klik w rok otwiera urządzenia z tego roku. Konsola, Kamery i RTV są w „Inne”.
      </p>
    </template>
    <p v-else class="text-sm text-surface-600 dark:text-surface-400">Brak urządzeń z datą zakupu.</p>
  </DashboardSection>
</template>
