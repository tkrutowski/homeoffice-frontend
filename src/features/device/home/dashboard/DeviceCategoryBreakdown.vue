<script setup lang="ts">
  import { computed } from 'vue';
  import { UtilsService } from '@/service/UtilsService';
  import DashboardSection from '@/features/device/home/dashboard/DashboardSection.vue';
  import type { CategoryAggregate } from '@/features/device/home/dashboardTypes';

  /** Wartość i liczba aktywnych urządzeń wg rodzaju. */
  const props = defineProps<{ categories: CategoryAggregate[]; loading?: boolean }>();

  const maxValue = computed(() => Math.max(1, ...props.categories.map(c => c.totalValue)));
</script>

<template>
  <DashboardSection title="Wg rodzaju">
    <template #aside>
      <span class="text-xs text-surface-600 dark:text-surface-400">aktywne</span>
    </template>

    <Skeleton v-if="loading" height="10rem" />
    <p v-else-if="categories.length === 0" class="text-sm text-surface-600 dark:text-surface-400">Brak urządzeń.</p>
    <div v-for="category in loading ? [] : categories" :key="category.name" class="flex flex-col gap-1">
      <span class="flex justify-between gap-2 text-[13px] text-surface-900 dark:text-surface-0">
        <span>
          {{ category.name }} <span class="text-surface-600 dark:text-surface-400">· {{ category.count }}</span>
        </span>
        <b class="tabular-nums">{{ UtilsService.formatCurrency(category.totalValue) }}</b>
      </span>
      <span class="block h-1.5 overflow-hidden rounded-full bg-surface-100 dark:bg-surface-800">
        <span
          class="block h-full rounded-full bg-primary"
          :style="{ width: `${(category.totalValue / maxValue) * 100}%` }"
        />
      </span>
    </div>
  </DashboardSection>
</template>
