<script setup lang="ts">
  import { computed } from 'vue';
  import moment from 'moment';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useDevicesListQuery } from '@/features/device/devices/queries/useDevicesQueries';
  import { useComputersListQuery } from '@/features/device/computers/queries/useComputersQueries';
  import { buildComputerAlerts, buildDeviceAlerts } from '@/features/device/home/useDeviceDashboard';
  import { UtilsService } from '@/service/UtilsService';
  import ModuleCard from '@/features/home/ModuleCard.vue';
  import ModuleCardAction from '@/features/home/ModuleCardAction.vue';

  /** Karta Urządzeń: aktywne urządzenia i komputery, ich wartość, ostatni zakup, braki w danych (jak tablica Device). */
  const authStore = useAuthorizationStore();
  const canDevices = computed(() => authStore.hasAccessDevice);
  const canComputers = computed(() => authStore.hasAccessComputer);

  const devicesQuery = useDevicesListQuery(canDevices);
  const computersQuery = useComputersListQuery(canComputers);

  const devices = computed(() => (devicesQuery.data.value ?? []).filter(device => device.activeStatus === 'ACTIVE'));
  const computers = computed(() =>
    (computersQuery.data.value ?? []).filter(computer => computer.activeStatus === 'ACTIVE')
  );

  const totalValue = computed(() =>
    devices.value.reduce((sum, device) => sum + (Number(device.purchaseAmount) || 0), 0)
  );
  const totalValueLabel = computed(() =>
    totalValue.value.toLocaleString('pl-PL', { notation: 'compact', maximumFractionDigits: 1 })
  );

  const lastPurchase = computed(() =>
    devices.value
      .filter(device => device.purchaseDate)
      .reduce<(typeof devices.value)[number] | null>(
        (latest, device) =>
          !latest || new Date(device.purchaseDate!).getTime() > new Date(latest.purchaseDate!).getTime()
            ? device
            : latest,
        null
      )
  );

  // Te same reguły co „Do uzupełnienia” na tablicy Device (bez zdjęcia, szczegółów, firmy; komputer bez części).
  const alertsCount = computed(
    () =>
      buildDeviceAlerts(devicesQuery.data.value ?? []).length +
      buildComputerAlerts(computersQuery.data.value ?? []).length
  );
</script>

<template>
  <ModuleCard
    icon="pi-desktop"
    title="Urządzenia"
    subtitle="Sprzęt w domu"
    :to="{ name: 'DevicesHome' }"
    :locked="!authStore.hasAccessDevice"
  >
    <div v-if="devicesQuery.isPending.value" class="flex flex-col gap-2.5">
      <Skeleton height="2.5rem" />
      <Skeleton height="3.5rem" />
    </div>
    <template v-else>
      <div class="grid grid-cols-3 gap-2.5">
        <span class="flex flex-col gap-0.5">
          <b class="text-[22px] text-surface-900 dark:text-surface-0">{{ devices.length }}</b>
          <span class="text-xs text-surface-600 dark:text-surface-400">
            {{ UtilsService.pluralPl(devices.length, 'urządzenie', 'urządzenia', 'urządzeń') }}
          </span>
        </span>
        <span v-if="canComputers" class="flex flex-col gap-0.5">
          <b class="text-[22px] text-surface-900 dark:text-surface-0">{{ computers.length }}</b>
          <span class="text-xs text-surface-600 dark:text-surface-400">
            {{ UtilsService.pluralPl(computers.length, 'komputer', 'komputery', 'komputerów') }}
          </span>
        </span>
        <span class="flex flex-col gap-0.5">
          <b class="text-[22px] text-surface-900 dark:text-surface-0">{{ totalValueLabel }}</b>
          <span class="text-xs text-surface-600 dark:text-surface-400">wartość, zł</span>
        </span>
      </div>

      <div v-if="lastPurchase" class="flex flex-col gap-1 border-t border-surface-200 pt-3.5 dark:border-surface-700">
        <span class="text-xs text-surface-600 dark:text-surface-400">Ostatni zakup</span>
        <span class="truncate text-[15px] font-semibold text-surface-900 dark:text-surface-0">{{
          lastPurchase.name
        }}</span>
        <span class="text-sm text-surface-600 dark:text-surface-400">
          {{ moment(lastPurchase.purchaseDate).format('DD.MM.YYYY') }}
          <template v-if="Number(lastPurchase.purchaseAmount) > 0">
            · {{ UtilsService.formatCurrency(lastPurchase.purchaseAmount) }}
          </template>
        </span>
      </div>

      <router-link
        v-if="alertsCount > 0"
        :to="{ name: 'DevicesHome' }"
        class="flex min-h-11 items-center gap-2.5 rounded-lg bg-sky-50 px-3 text-sm text-sky-800 transition-colors hover:bg-sky-100 dark:bg-sky-950 dark:text-sky-200 dark:hover:bg-sky-900"
      >
        <i class="pi pi-info-circle" aria-hidden="true" />
        <span class="flex-1"
          >{{ alertsCount }} {{ UtilsService.pluralPl(alertsCount, 'brak', 'braki', 'braków') }} w danych</span
        >
        <i class="pi pi-chevron-right text-xs" aria-hidden="true" />
      </router-link>
    </template>

    <template #actions>
      <ModuleCardAction
        primary
        icon="pi-plus"
        label="Urządzenie"
        :to="{ name: 'Device', params: { isEdit: 'false', deviceId: 0 } }"
      />
      <ModuleCardAction v-if="canComputers" label="Komputery" :to="{ name: 'Computers' }" />
    </template>
  </ModuleCard>
</template>
