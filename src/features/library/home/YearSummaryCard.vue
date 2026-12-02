<script setup lang="ts">
  import { computed } from 'vue';
  import { useBookStatisticsQuery } from '@/features/library/shelf/queries/useUserbooksQueries';

  /** Tablica: liczba przeczytanych w bieżącym roku wg wydania (te same dane co widok Statystyki). */
  const currentYear = new Date().getFullYear();
  const { data: statisticsData, isLoading } = useBookStatisticsQuery();

  const tiles = computed(() => {
    const stat = (statisticsData.value ?? []).find(s => s.year === currentYear);
    return [
      { label: 'książki', value: stat?.book ?? 0 },
      { label: 'e-booki', value: stat?.ebook ?? 0 },
      { label: 'audiobooki', value: stat?.audiobook ?? 0 },
    ];
  });
  const total = computed(() => tiles.value.reduce((sum, tile) => sum + tile.value, 0));
</script>

<template>
  <section
    aria-labelledby="year-summary-heading"
    class="flex flex-col gap-3.5 rounded-2xl border border-surface-200 bg-surface-0 p-5 dark:border-surface-700 dark:bg-surface-900"
  >
    <div class="flex items-baseline justify-between">
      <h2 id="year-summary-heading" class="text-lg font-bold text-surface-900 dark:text-surface-0">
        Rok {{ currentYear }}
      </h2>
      <span v-if="!isLoading" class="text-sm text-surface-600 dark:text-surface-400">razem {{ total }}</span>
    </div>
    <div class="grid grid-cols-3 gap-2.5">
      <div
        v-for="tile in tiles"
        :key="tile.label"
        class="flex flex-col gap-1 rounded-xl bg-surface-100 p-3 dark:bg-surface-950"
      >
        <span class="text-2xl font-bold text-surface-900 dark:text-surface-0">{{ isLoading ? '–' : tile.value }}</span>
        <span class="text-xs text-surface-600 dark:text-surface-400">{{ tile.label }}</span>
      </div>
    </div>
    <router-link :to="{ name: 'Statistics' }" class="text-sm font-semibold text-primary">Statystyki →</router-link>
  </section>
</template>
