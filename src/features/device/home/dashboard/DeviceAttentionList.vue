<script setup lang="ts">
  import { computerLocation } from '@/features/device/computers/computerModel';
  import { computed, ref } from 'vue';
  import moment from 'moment';
  import type { RouteLocationRaw } from 'vue-router';
  import { UtilsService } from '@/service/UtilsService';
  import DashboardSection from '@/features/device/home/dashboard/DashboardSection.vue';
  import type { DashboardAlert, ExpiringItem } from '@/features/device/home/dashboardTypes';

  /**
   * „Wymaga uwagi”: kończące się gwarancje i ubezpieczenia, komputery bez wymaganych podzespołów,
   * a braki danych w urządzeniach zwinięte do jednej linii.
   */
  const props = defineProps<{
    expiring: ExpiringItem[];
    computerAlerts: DashboardAlert[];
    dataGaps: DashboardAlert[];
    loading?: boolean;
  }>();

  interface Row {
    id: string;
    name: string;
    meta: string;
    chip: string;
    danger?: boolean;
    to: RouteLocationRaw;
  }

  // Sam parametr - karta urządzenia otwiera się nad Tablicą.
  const deviceRoute = (deviceId: number): RouteLocationRaw => ({ query: { device: deviceId } });

  const daysLabel = (days: number) =>
    days === 0 ? 'dziś' : `za ${days} ${UtilsService.pluralPl(days, 'dzień', 'dni', 'dni')}`;

  const expiringRows = (kind: ExpiringItem['kind']): Row[] =>
    props.expiring
      .filter(item => item.kind === kind)
      .map(item => ({
        id: item.id,
        name: item.name,
        meta: [item.category, item.firm].filter(Boolean).join(' · '),
        chip: `${daysLabel(item.daysLeft)} · ${moment(item.endDate).format('DD.MM.YYYY')}`,
        to: deviceRoute(item.deviceId),
      }));

  const groups = computed(() =>
    [
      { label: 'Gwarancja kończy się', rows: expiringRows('WARRANTY') },
      { label: 'Ubezpieczenie kończy się', rows: expiringRows('INSURANCE') },
      {
        label: 'Komputery',
        rows: props.computerAlerts.map((alert): Row => ({
          id: alert.id,
          name: alert.message,
          meta: '',
          chip: 'Uzupełnij',
          danger: true,
          to: computerLocation({ id: alert.entityId, computerType: 'DESKTOP' }),
        })),
      },
    ].filter(group => group.rows.length > 0)
  );

  const count = computed(() => groups.value.reduce((sum, group) => sum + group.rows.length, 0));

  const gapDevices = computed(() => new Set(props.dataGaps.map(gap => gap.entityId)).size);
  const showGaps = ref(false);
</script>

<template>
  <DashboardSection title="Wymaga uwagi">
    <template #aside>
      <Badge v-if="count > 0" :value="count" severity="warn" />
    </template>

    <Skeleton v-if="loading" height="8rem" />
    <template v-else>
      <p v-if="count === 0" class="text-sm text-surface-600 dark:text-surface-400">Wszystko w porządku.</p>

      <div v-for="group in groups" :key="group.label" class="flex flex-col">
        <span class="py-1 text-xs font-semibold uppercase tracking-wider text-surface-600 dark:text-surface-400">
          {{ group.label }}
        </span>
        <router-link
          v-for="row in group.rows"
          :key="row.id"
          :to="row.to"
          class="flex min-h-11 items-center gap-3 border-t border-surface-100 py-2 hover:bg-surface-50 dark:border-surface-800 dark:hover:bg-surface-800"
        >
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="text-sm font-semibold text-surface-900 dark:text-surface-0">{{ row.name }}</span>
            <span v-if="row.meta" class="text-xs text-surface-600 dark:text-surface-400">{{ row.meta }}</span>
          </span>
          <Tag :value="row.chip" :severity="row.danger ? 'danger' : 'warn'" class="shrink-0 text-xs" />
        </router-link>
      </div>

      <template v-if="dataGaps.length > 0">
        <button
          type="button"
          class="self-start rounded-lg border border-dashed border-surface-300 bg-surface-50 px-3 py-2 text-left text-[13px] text-surface-700 dark:border-surface-600 dark:bg-surface-800 dark:text-surface-300"
          :aria-expanded="showGaps"
          @click="showGaps = !showGaps"
        >
          Braki danych w {{ gapDevices }}
          {{ UtilsService.pluralPl(gapDevices, 'urządzeniu', 'urządzeniach', 'urządzeniach') }} ·
          {{ showGaps ? 'Ukryj' : 'Pokaż' }}
        </button>
        <ul v-if="showGaps" class="max-h-72 overflow-y-auto">
          <li v-for="gap in dataGaps" :key="gap.id" class="border-t border-surface-100 dark:border-surface-800">
            <router-link
              :to="deviceRoute(gap.entityId!)"
              class="block py-2 text-[13px] text-surface-700 hover:text-primary dark:text-surface-300"
            >
              {{ gap.message }}
            </router-link>
          </li>
        </ul>
      </template>
    </template>
  </DashboardSection>
</template>
