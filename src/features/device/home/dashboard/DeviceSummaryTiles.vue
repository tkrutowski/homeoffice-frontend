<script setup lang="ts">
  import { computed } from 'vue';
  import type { RouteLocationRaw } from 'vue-router';
  import { UtilsService } from '@/service/UtilsService';
  import type { DeviceSummary } from '@/features/device/home/dashboardTypes';

  const props = defineProps<{ summary: DeviceSummary; loading?: boolean }>();

  interface Tile {
    label: string;
    value: string;
    sub: string;
    warn?: boolean;
    to: RouteLocationRaw;
  }

  const plural = (count: number, one: string, few: string, many: string) =>
    `${count} ${UtilsService.pluralPl(count, one, few, many)}`;

  const tiles = computed((): Tile[] => {
    const s = props.summary;
    return [
      {
        label: 'Wartość aktywnych',
        value: `${UtilsService.formatCurrency(s.activeValue)}`,
        sub: plural(s.activeCount, 'urządzenie', 'urządzenia', 'urządzeń'),
        to: { name: 'Devices' },
      },
      {
        label: 'Komputery',
        value: String(s.computers),
        sub: `${plural(s.desktops, 'desktop', 'desktopy', 'desktopów')} · ${plural(s.laptops, 'laptop', 'laptopy', 'laptopów')}`,
        to: { name: 'Computers' },
      },
      {
        label: 'Na gwarancji',
        value: String(s.underWarranty),
        sub: s.warrantyEnding > 0 ? `${s.warrantyEnding} kończy się w ciągu 90 dni` : 'nic się wkrótce nie kończy',
        warn: s.warrantyEnding > 0,
        to: { name: 'Devices', query: { warranty: s.warrantyEnding > 0 ? 'ENDING' : 'VALID' } },
      },
      {
        label: `Zakupy w ${s.year}`,
        value: `${UtilsService.formatCurrency(s.yearValue)}`,
        sub: `${plural(s.yearCount, 'urządzenie', 'urządzenia', 'urządzeń')} · w ${s.year - 1}: ${UtilsService.formatCurrency(s.previousYearValue)}`,
        to: { name: 'Devices', query: { year: s.year } },
      },
    ];
  });
</script>

<template>
  <div class="grid grid-cols-2 gap-2.5 md:gap-4 lg:grid-cols-4">
    <template v-if="loading">
      <Skeleton v-for="n in 4" :key="n" height="6rem" />
    </template>
    <template v-else>
      <router-link
        v-for="tile in tiles"
        :key="tile.label"
        :to="tile.to"
        class="flex min-w-0 flex-col gap-1 rounded-xl border border-surface-200 bg-surface-0 px-3.5 py-3 transition-colors hover:border-primary md:px-4.5 md:py-4 dark:border-surface-700 dark:bg-surface-900"
      >
        <span class="text-xs font-medium text-surface-600 md:text-[13px] dark:text-surface-400">{{ tile.label }}</span>
        <span class="text-xl font-bold tabular-nums text-surface-900 md:text-2xl dark:text-surface-0">{{
          tile.value
        }}</span>
        <span
          class="text-xs"
          :class="
            tile.warn ? 'font-semibold text-amber-700 dark:text-amber-400' : 'text-surface-600 dark:text-surface-400'
          "
          >{{ tile.sub }}</span
        >
      </router-link>
    </template>
  </div>
</template>
