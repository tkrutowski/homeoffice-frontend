<script setup lang="ts">
  import { computerLocation } from '@/features/device/computers/computerModel';
  import { UtilsService } from '@/service/UtilsService';
  import DashboardSection from '@/features/device/home/dashboard/DashboardSection.vue';
  import type { ComputerListItem } from '@/features/device/home/dashboardTypes';

  defineProps<{ computers: ComputerListItem[]; loading?: boolean }>();
</script>

<template>
  <DashboardSection title="Komputery">
    <template #aside>
      <router-link :to="{ name: 'Computers' }" class="text-[13px] font-semibold text-primary">Wszystkie ›</router-link>
    </template>

    <Skeleton v-if="loading" height="8rem" />
    <p v-else-if="computers.length === 0" class="text-sm text-surface-600 dark:text-surface-400">Brak komputerów.</p>
    <div v-else class="flex flex-col">
      <router-link
        v-for="computer in computers"
        :key="`${computer.isLaptop}-${computer.id}`"
        :to="computerLocation({ id: computer.id, computerType: computer.isLaptop ? 'LAPTOP' : 'DESKTOP' })"
        class="flex flex-col gap-0.5 border-t border-surface-100 py-2.5 hover:bg-surface-50 dark:border-surface-800 dark:hover:bg-surface-800"
      >
        <span class="flex items-center gap-2">
          <span class="min-w-0 flex-1 truncate text-sm font-semibold text-surface-900 dark:text-surface-0">{{
            computer.name
          }}</span>
          <Tag
            v-if="computer.missingParts > 0"
            severity="danger"
            class="text-xs"
            :value="`${computer.missingParts} ${UtilsService.pluralPl(computer.missingParts, 'brak', 'braki', 'braków')}`"
          />
          <Tag v-else severity="secondary" class="text-xs" :value="computer.isLaptop ? 'Laptop' : 'Desktop'" />
        </span>
        <span class="line-clamp-2 text-xs text-surface-600 dark:text-surface-400">{{ computer.summary }}</span>
      </router-link>
    </div>
  </DashboardSection>
</template>
