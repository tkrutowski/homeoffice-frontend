<script setup lang="ts">
  import { deviceTypeLabel } from '@/features/device/devices/deviceComponent';
  import { computed, ref, watch } from 'vue';
  import moment from 'moment';
  import { useRoute, useRouter } from 'vue-router';
  import TheMenuDevice from '@/features/device/_shared/TheMenuDevice.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import { UtilsService } from '@/service/UtilsService';
  import type { ActiveStatus } from '@/types/ActiveStatus';
  import type { WarrantyState } from '@/features/device/devices/deviceStatus';
  import { deviceChip } from '@/features/device/devices/deviceStatus';
  import { useDevicesListQuery } from '@/features/device/devices/queries/useDevicesQueries';
  import { DEVICES_PAGE_SIZE, useDevicesCatalog } from '@/features/device/devices/useDevicesCatalog';
  import { useDeviceDetails } from '@/features/device/devices/useDeviceDetails';
  import DevicesFilters from '@/features/device/devices/DevicesFilters.vue';
  import DeviceThumb from '@/features/device/devices/DeviceThumb.vue';
  import DeviceActions from '@/features/device/devices/DeviceActions.vue';

  /** Spis urządzeń: siatka albo lista (komputer), zwarta lista na telefonie; klik otwiera kartę urządzenia. */
  UtilsService.getTypesForDevice();

  const route = useRoute();
  const router = useRouter();
  const { data, isLoading } = useDevicesListQuery();
  const devices = computed(() => data.value ?? []);
  const { search, status, warranty, year, view, page, filtered, filteredValue, filterCount, clearFilters } =
    useDevicesCatalog(devices);
  const { openDeviceDetails } = useDeviceDetails();

  // Wejście z Tablicy: `?year=` / `?warranty=` ustawia filtr i znika z adresu.
  watch(
    () => [route.query.year, route.query.warranty],
    ([yearParam, warrantyParam]) => {
      if (!yearParam && !warrantyParam) return;
      clearFilters();
      status.value = yearParam ? 'ALL' : 'ACTIVE';
      if (yearParam) year.value = Number(yearParam);
      if (warrantyParam) warranty.value = warrantyParam as WarrantyState;
      void router.replace({ query: { ...route.query, year: undefined, warranty: undefined } });
    },
    { immediate: true }
  );

  const isDesktop = useMediaQuery('(min-width: 768px)');
  const showFilters = ref(false);
  const statusOptions: { label: string; value: ActiveStatus }[] = [
    { label: 'Aktywne', value: 'ACTIVE' },
    { label: 'Nieaktywne', value: 'INACTIVE' },
    { label: 'Wszystkie', value: 'ALL' },
  ];
  const viewOptions = [
    { label: 'Siatka', value: 'grid' },
    { label: 'Lista', value: 'rows' },
  ];

  // Komputer: strony; telefon: „Pokaż więcej”.
  const shown = ref(DEVICES_PAGE_SIZE);
  watch(filtered, () => {
    if (page.value * DEVICES_PAGE_SIZE >= filtered.value.length) page.value = 0;
  });
  watch([search, status, filterCount], () => (shown.value = DEVICES_PAGE_SIZE));
  const items = computed(() =>
    isDesktop.value
      ? filtered.value.slice(page.value * DEVICES_PAGE_SIZE, (page.value + 1) * DEVICES_PAGE_SIZE)
      : filtered.value.slice(0, shown.value)
  );

  const date = (value: Date | null) => (value ? moment(value).format('DD.MM.YYYY') : '—');

  const actions = ref<InstanceType<typeof DeviceActions> | null>(null);

  const ROW_GRID =
    'grid grid-cols-[minmax(0,3fr)_minmax(0,1.4fr)_6.5rem_8rem_minmax(0,1.5fr)_2.5rem] items-center gap-3 px-4';
  const mutedClass = 'text-surface-600 dark:text-surface-400';
  const boxClass = 'rounded-xl border border-surface-200 bg-surface-0 dark:border-surface-700 dark:bg-surface-900';
</script>

<template>
  <MainPageShell>
    <template #top>
      <TheMenuDevice />
    </template>
    <DeviceActions ref="actions" />

    <div class="mx-auto flex w-full max-w-7xl flex-col gap-3 p-4 text-surface-900 md:p-6 dark:text-surface-0">
      <div class="flex flex-wrap items-center gap-3">
        <h1 class="hidden text-2xl font-bold md:block">Urządzenia</h1>
        <span class="text-sm" :class="mutedClass">
          {{ filtered.length }} z {{ devices.length }} · {{ UtilsService.formatCurrency(filteredValue) }}
        </span>
        <span class="flex-1" />
        <SelectButton
          v-model="status"
          :options="statusOptions"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          aria-label="Status"
          class="max-md:w-full max-md:*:flex-1"
        />
        <SelectButton
          v-model="view"
          :options="viewOptions"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          aria-label="Widok"
          class="max-md:hidden"
        />
      </div>

      <div class="flex flex-wrap items-center gap-2 md:p-3" :class="isDesktop ? boxClass : ''">
        <IconField class="min-w-0 flex-1 md:min-w-64">
          <InputIcon class="pi pi-search" />
          <InputText v-model="search" placeholder="Szukaj: nazwa, parametry, notatki" aria-label="Szukaj" fluid />
        </IconField>
        <template v-if="isDesktop">
          <DevicesFilters :devices="devices" />
          <Button v-if="filterCount || search" label="Wyczyść" text @click="clearFilters" />
        </template>
        <Button
          v-else
          :label="filterCount ? `Filtry · ${filterCount}` : 'Filtry'"
          outlined
          :severity="filterCount ? undefined : 'secondary'"
          @click="showFilters = true"
        />
      </div>

      <Drawer
        v-model:visible="showFilters"
        position="bottom"
        header="Filtry i sortowanie"
        :pt="{ root: { class: 'h-auto! max-h-[85dvh] rounded-t-2xl' } }"
      >
        <div class="flex flex-col gap-3">
          <DevicesFilters :devices="devices" />
          <div class="flex justify-end gap-2">
            <Button label="Wyczyść" text severity="secondary" @click="clearFilters" />
            <Button :label="`Pokaż ${filtered.length}`" @click="showFilters = false" />
          </div>
        </div>
      </Drawer>

      <Skeleton v-if="isLoading" height="20rem" />
      <p v-else-if="filtered.length === 0" class="p-6 text-center text-sm" :class="[boxClass, mutedClass]">
        Nie znaleziono urządzeń.
      </p>

      <!-- Telefon -->
      <div v-else-if="!isDesktop" class="overflow-hidden pb-16" :class="boxClass">
        <button
          v-for="device in items"
          :key="device.id"
          type="button"
          class="flex w-full items-center gap-3 border-b border-surface-100 px-3 py-2.5 text-left last:border-b-0 dark:border-surface-800"
          @click="openDeviceDetails(device.id)"
        >
          <DeviceThumb :src="device.imageUrl" :alt="device.name" class="h-12 w-12 rounded-lg" />
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="truncate text-sm font-semibold">{{ device.name }}</span>
            <span class="truncate text-xs" :class="mutedClass">
              {{ [deviceTypeLabel(device), device.firm?.name, date(device.purchaseDate)].filter(Boolean).join(' · ') }}
            </span>
          </span>
          <span class="flex shrink-0 flex-col items-end gap-1">
            <span class="text-sm font-bold tabular-nums">{{ UtilsService.formatCurrency(device.purchaseAmount) }}</span>
            <Tag :value="deviceChip(device).label" :severity="deviceChip(device).severity" class="text-[11px]" />
          </span>
        </button>
      </div>

      <!-- Siatka -->
      <div v-else-if="view === 'grid'" class="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
        <article
          v-for="device in items"
          :key="device.id"
          class="flex flex-col overflow-hidden transition-colors hover:border-primary"
          :class="[boxClass, device.activeStatus === 'INACTIVE' ? 'opacity-70' : '']"
        >
          <button type="button" :aria-label="`Karta: ${device.name}`" @click="openDeviceDetails(device.id)">
            <DeviceThumb :src="device.imageUrl" :alt="device.name" class="h-36 w-full" />
          </button>
          <div class="flex flex-1 flex-col gap-1.5 p-3">
            <div class="flex items-center gap-1">
              <span class="flex-1 truncate text-xs font-medium" :class="mutedClass">{{ deviceTypeLabel(device) }}</span>
              <Button
                icon="pi pi-ellipsis-v"
                text
                rounded
                size="small"
                severity="secondary"
                :aria-label="`Akcje: ${device.name}`"
                @click="actions?.openMenu($event, device)"
              />
            </div>
            <button
              type="button"
              class="line-clamp-2 min-h-10 text-left text-[15px] font-bold leading-snug hover:text-primary"
              :title="device.name"
              @click="openDeviceDetails(device.id)"
            >
              {{ device.name }}
            </button>
            <span class="truncate text-xs" :class="mutedClass">
              {{ [device.firm?.name, date(device.purchaseDate)].filter(Boolean).join(' · ') }}
            </span>
            <div class="mt-auto flex flex-wrap items-center justify-between gap-1 pt-1">
              <b class="text-[15px] tabular-nums">{{ UtilsService.formatCurrency(device.purchaseAmount) }}</b>
              <Tag :value="deviceChip(device).label" :severity="deviceChip(device).severity" class="text-[11px]" />
            </div>
          </div>
        </article>
      </div>

      <!-- Lista -->
      <div v-else class="overflow-hidden" :class="boxClass">
        <div
          :class="[ROW_GRID, mutedClass]"
          class="border-b border-surface-200 py-2 text-xs font-semibold dark:border-surface-700"
        >
          <span>Urządzenie</span><span>Sklep</span><span>Zakup</span><span class="text-right">Kwota</span>
          <span>Stan</span><span />
        </div>
        <div
          v-for="device in items"
          :key="device.id"
          :class="ROW_GRID"
          class="cursor-pointer border-t border-surface-100 py-2 text-sm hover:bg-surface-50 dark:border-surface-800 dark:hover:bg-surface-800"
          @click="openDeviceDetails(device.id)"
        >
          <button type="button" class="flex min-w-0 items-center gap-3 text-left">
            <DeviceThumb :src="device.imageUrl" :alt="device.name" class="h-10 w-10 rounded-lg" />
            <span class="flex min-w-0 flex-col">
              <span class="truncate font-semibold" :title="device.name">{{ device.name }}</span>
              <span class="truncate text-xs" :class="mutedClass">{{ deviceTypeLabel(device) }}</span>
            </span>
          </button>
          <span class="truncate">{{ device.firm?.name }}</span>
          <span class="tabular-nums">{{ date(device.purchaseDate) }}</span>
          <b class="text-right tabular-nums">{{ UtilsService.formatCurrency(device.purchaseAmount) }}</b>
          <span><Tag :value="deviceChip(device).label" :severity="deviceChip(device).severity" class="text-xs" /></span>
          <Button
            icon="pi pi-ellipsis-v"
            text
            rounded
            size="small"
            severity="secondary"
            :aria-label="`Akcje: ${device.name}`"
            @click.stop="actions?.openMenu($event, device)"
          />
        </div>
      </div>

      <Paginator
        v-if="isDesktop && filtered.length > DEVICES_PAGE_SIZE"
        :first="page * DEVICES_PAGE_SIZE"
        :rows="DEVICES_PAGE_SIZE"
        :total-records="filtered.length"
        @page="page = $event.page"
      />
      <Button
        v-else-if="!isDesktop && filtered.length > shown"
        label="Pokaż więcej"
        outlined
        severity="secondary"
        class="mb-16"
        @click="shown += DEVICES_PAGE_SIZE"
      />
    </div>

    <router-link
      v-if="!isDesktop"
      :to="{ name: 'Device', params: { isEdit: 'false', deviceId: 0 } }"
      class="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-contrast shadow-lg"
      aria-label="Nowe urządzenie"
    >
      <i class="pi pi-plus text-xl" aria-hidden="true" />
    </router-link>
  </MainPageShell>
</template>
