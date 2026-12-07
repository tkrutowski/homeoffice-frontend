<script setup lang="ts">
  import { onMounted, ref } from 'vue';
  import TheMenuDevice from '@/features/device/_shared/TheMenuDevice.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import { useDeviceDashboard } from '@/features/device/home/useDeviceDashboard';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import { UtilsService } from '@/service/UtilsService';
  import DeviceSummaryTiles from '@/features/device/home/dashboard/DeviceSummaryTiles.vue';
  import DeviceAttentionList from '@/features/device/home/dashboard/DeviceAttentionList.vue';
  import DeviceCostChart from '@/features/device/home/dashboard/DeviceCostChart.vue';
  import DeviceCategoryBreakdown from '@/features/device/home/dashboard/DeviceCategoryBreakdown.vue';
  import DeviceComputerList from '@/features/device/home/dashboard/DeviceComputerList.vue';
  import DeviceRecentPurchases from '@/features/device/home/dashboard/DeviceRecentPurchases.vue';
  import DeviceRecentChanges from '@/features/device/home/dashboard/DeviceRecentChanges.vue';

  /**
   * Tablica Urządzeń: kafelki, „Wymaga uwagi”, zakupy w czasie, ostatnie zakupy; z boku komputery, rodzaje
   * i ostatnie zmiany. Na telefonie wykres i rodzaje są pod „Pokaż statystyki”.
   */
  UtilsService.getTypesForDevice();

  const authorizationStore = useAuthorizationStore();
  const {
    isLoading,
    isLoadingAudit,
    isEmpty,
    loadDashboardData,
    summary,
    categories,
    chartData,
    expiring,
    computerAlerts,
    dataGaps,
    computerListItems,
    recentPurchases,
    recentChanges,
  } = useDeviceDashboard();

  const isDesktopWidth = useMediaQuery('(min-width: 768px)');
  const showStats = ref(false);

  onMounted(() => {
    loadDashboardData();
  });
</script>

<template>
  <MainPageShell>
    <template #top>
      <TheMenuDevice />
    </template>

    <div class="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 md:gap-5 md:p-6">
      <h1 class="hidden text-2xl font-bold text-surface-900 md:block dark:text-surface-0">Tablica urządzeń</h1>

      <p
        v-if="!isLoading && isEmpty"
        class="rounded-xl border border-surface-200 bg-surface-0 px-4 py-3 text-sm text-surface-600 dark:border-surface-700 dark:bg-surface-900 dark:text-surface-400"
      >
        Katalog jest pusty. Dodaj urządzenia lub komputery, aby zobaczyć statystyki.
      </p>

      <DeviceSummaryTiles :summary="summary" :loading="isLoading" />

      <div class="grid grid-cols-1 items-start gap-4 md:gap-5 lg:grid-cols-3">
        <div class="flex min-w-0 flex-col gap-4 md:gap-5 lg:col-span-2">
          <DeviceAttentionList
            :expiring="expiring"
            :computer-alerts="computerAlerts"
            :data-gaps="dataGaps"
            :loading="isLoading"
          />
          <DeviceCostChart v-if="isDesktopWidth" :chart-data="chartData" :loading="isLoading" />
          <DeviceRecentPurchases :purchases="recentPurchases" :loading="isLoading" />
        </div>

        <div class="flex min-w-0 flex-col gap-4 md:gap-5">
          <DeviceComputerList
            v-if="authorizationStore.hasAccessComputer"
            :computers="computerListItems"
            :loading="isLoading"
          />
          <DeviceCategoryBreakdown v-if="isDesktopWidth" :categories="categories" :loading="isLoading" />
          <DeviceRecentChanges :changes="recentChanges" :loading="isLoadingAudit" />
          <template v-if="!isDesktopWidth">
            <Button
              :label="showStats ? 'Ukryj statystyki' : 'Pokaż statystyki'"
              icon="pi pi-chart-bar"
              outlined
              severity="secondary"
              :aria-expanded="showStats"
              @click="showStats = !showStats"
            />
            <template v-if="showStats">
              <DeviceCostChart :chart-data="chartData" :loading="isLoading" />
              <DeviceCategoryBreakdown :categories="categories" :loading="isLoading" />
            </template>
          </template>
        </div>
      </div>
    </div>
  </MainPageShell>
</template>
