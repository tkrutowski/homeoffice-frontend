<script setup lang="ts">
  import { UtilsService } from '@/service/UtilsService';
  import DashboardSection from '@/features/device/home/dashboard/DashboardSection.vue';
  import type { AuditChangeEntry } from '@/features/device/home/dashboardTypes';

  defineProps<{ changes: AuditChangeEntry[]; loading?: boolean }>();

  const ACTIONS = {
    CREATE: { label: 'Nowe', severity: 'success' },
    UPDATE: { label: 'Zmiana', severity: 'info' },
    DELETE: { label: 'Usunięte', severity: 'secondary' },
  } as const;
</script>

<template>
  <DashboardSection title="Ostatnie zmiany">
    <Skeleton v-if="loading" height="8rem" />
    <p v-else-if="changes.length === 0" class="text-sm text-surface-600 dark:text-surface-400">
      Brak zarejestrowanych zmian.
    </p>
    <ul v-else class="flex flex-col">
      <li
        v-for="entry in changes"
        :key="`${entry.entityType}-${entry.id}`"
        class="flex items-start gap-2.5 border-t border-surface-100 py-2 text-[13px] dark:border-surface-800"
      >
        <Tag :value="ACTIONS[entry.action].label" :severity="ACTIONS[entry.action].severity" class="shrink-0 text-xs" />
        <span class="min-w-0 flex-1 text-surface-900 dark:text-surface-0">
          {{ entry.entityName }}
          <span class="text-surface-600 dark:text-surface-400">
            · {{ entry.entityType === 'DEVICE' ? 'urządzenie' : 'komputer' }}
          </span>
        </span>
        <span class="shrink-0 text-surface-600 dark:text-surface-400" :title="entry.user">
          {{ UtilsService.relativeDay(entry.timestamp) }}
        </span>
      </li>
    </ul>
  </DashboardSection>
</template>
