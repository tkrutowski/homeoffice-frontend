<script setup lang="ts">
  import moment from 'moment';
  import { UtilsService } from '@/service/UtilsService';
  import DashboardSection from '@/features/device/home/dashboard/DashboardSection.vue';
  import type { RecentPurchaseItem } from '@/features/device/home/dashboardTypes';

  defineProps<{ purchases: RecentPurchaseItem[]; loading?: boolean }>();
</script>

<template>
  <DashboardSection title="Ostatnie zakupy">
    <template #aside>
      <router-link :to="{ name: 'DevicesList' }" class="text-[13px] font-semibold text-primary">
        Wszystkie urządzenia ›
      </router-link>
    </template>

    <Skeleton v-if="loading" height="10rem" />
    <p v-else-if="purchases.length === 0" class="text-sm text-surface-600 dark:text-surface-400">Brak zakupów.</p>
    <div v-else class="flex flex-col">
      <router-link
        v-for="item in purchases"
        :key="item.id"
        :to="{ name: 'Device', params: { isEdit: 'true', deviceId: item.id } }"
        class="flex min-h-11 items-center gap-3 border-t border-surface-100 py-2 hover:bg-surface-50 dark:border-surface-800 dark:hover:bg-surface-800"
      >
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="truncate text-sm font-semibold text-surface-900 dark:text-surface-0">{{ item.name }}</span>
          <span class="text-xs text-surface-600 dark:text-surface-400">
            {{ [item.category, item.firm, moment(item.purchaseDate).format('DD.MM.YYYY')].filter(Boolean).join(' · ') }}
          </span>
        </span>
        <span class="shrink-0 text-sm font-bold tabular-nums text-surface-900 dark:text-surface-0">{{
          UtilsService.formatCurrency(item.amount)
        }}</span>
      </router-link>
    </div>
  </DashboardSection>
</template>
