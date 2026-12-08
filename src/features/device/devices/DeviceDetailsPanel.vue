<script setup lang="ts">
  import { deviceTypeLabel } from '@/features/device/devices/deviceComponent';
  import { computerLocation } from '@/features/device/computers/computerModel';
  import { computed, ref } from 'vue';
  import moment from 'moment';
  import { useRouter } from 'vue-router';
  import { UtilsService } from '@/service/UtilsService';
  import { FileService } from '@/service/FileService';
  import { useAuthorizationStore } from '@/stores/authorization';
  import FileUrlsPreviewDialog from '@/components/FileUrlsPreviewDialog.vue';
  import { useDeviceQuery, useDevicesListQuery } from '@/features/device/devices/queries/useDevicesQueries';
  import { useComputersListQuery } from '@/features/device/computers/queries/useComputersQueries';
  import { useDeviceDetails } from '@/features/device/devices/useDeviceDetails';
  import { computersByDeviceId, daysUntil, deviceChip, EXPIRING_DAYS } from '@/features/device/devices/deviceStatus';
  import DeviceThumb from '@/features/device/devices/DeviceThumb.vue';
  import DeviceActions from '@/features/device/devices/DeviceActions.vue';

  /** Karta urządzenia (tylko odczyt): panel z prawej, na telefonie pełny ekran. Otwierana `?device=<id>`. */
  const authorizationStore = useAuthorizationStore();
  const { deviceId, closeDeviceDetails, closeForNavigation } = useDeviceDetails();

  const open = computed(() => deviceId.value !== null);
  const visible = computed({
    get: () => open.value,
    set: value => {
      if (!value) closeDeviceDetails();
    },
  });

  const listQuery = useDevicesListQuery(open);
  const detailQuery = useDeviceQuery(() => deviceId.value ?? 0, open);
  const computersQuery = useComputersListQuery(computed(() => open.value && authorizationStore.hasAccessComputer));

  // Zanim przyjdą pełne dane, pokazujemy pozycję z listy.
  const device = computed(
    () => detailQuery.data.value ?? listQuery.data.value?.find(d => d.id === deviceId.value) ?? null
  );
  const computer = computed(() =>
    device.value ? computersByDeviceId(computersQuery.data.value ?? []).get(device.value.id) : undefined
  );

  const date = (value: Date | null) => (value ? moment(value).format('DD.MM.YYYY') : '—');

  const used = computed(() => {
    if (!device.value?.purchaseDate) return '—';
    const end = device.value.sellDate ? moment(device.value.sellDate) : moment();
    const months = Math.max(0, end.diff(moment(device.value.purchaseDate), 'months'));
    const years = Math.floor(months / 12);
    const parts = [];
    if (years) parts.push(`${years} ${UtilsService.pluralPl(years, 'rok', 'lata', 'lat')}`);
    if (months % 12 || !years) parts.push(`${months % 12} mies.`);
    return parts.join(' ');
  });

  const periods = computed(() => {
    const d = device.value;
    if (!d) return [];
    return [
      { label: 'Gwarancja', end: d.warrantyEndDate },
      { label: 'Ubezpieczenie', end: d.insuranceEndDate },
    ].map(({ label, end }) => {
      const days = daysUntil(end);
      let progress = 100;
      if (end && d.purchaseDate) {
        const total = moment(end).diff(moment(d.purchaseDate), 'days');
        if (total > 0) progress = Math.min(100, Math.max(0, (moment().diff(d.purchaseDate, 'days') / total) * 100));
      }
      return { label, end, days, progress };
    });
  });

  const details = computed(() =>
    device.value?.details instanceof Map ? [...device.value.details.entries()] : ([] as [string, string][])
  );
  const files = computed(() => device.value?.files ?? []);

  const previewVisible = ref(false);
  const previewIndex = ref(0);
  function preview(index: number) {
    previewIndex.value = index;
    previewVisible.value = true;
  }

  const actions = ref<InstanceType<typeof DeviceActions> | null>(null);

  async function edit() {
    const id = device.value?.id;
    if (!id) return;
    await closeForNavigation();
    void router.push({ name: 'Device', params: { isEdit: 'true', deviceId: id } });
  }
  async function openComputers() {
    const target = computer.value;
    await closeForNavigation();
    if (target) void router.push(computerLocation(target));
  }

  const router = useRouter();
  const headingClass = 'text-[15px] font-bold text-surface-900 dark:text-surface-0';
  const mutedClass = 'text-surface-600 dark:text-surface-400';
</script>

<template>
  <!-- Poza Drawer: okna akcji nie mogą znikać razem z panelem. -->
  <DeviceActions ref="actions" @deleted="closeDeviceDetails" />
  <FileUrlsPreviewDialog v-model:visible="previewVisible" :items="files" :initial-index="previewIndex" />

  <Drawer
    v-model:visible="visible"
    position="right"
    :pt="{
      root: { class: 'w-full! md:w-[34rem]!' },
      header: { class: 'border-b border-surface-200 py-2! pl-2! md:pl-6! dark:border-surface-700' },
      content: { class: 'p-0!' },
      pcCloseButton: { root: { class: 'max-md:hidden!' } },
    }"
  >
    <template #header>
      <div class="flex flex-1 items-center gap-1">
        <Button
          icon="pi pi-arrow-left"
          text
          rounded
          severity="secondary"
          class="h-11 w-11 md:hidden"
          aria-label="Wstecz"
          @click="visible = false"
        />
        <span class="flex-1 text-sm" :class="mutedClass">Karta urządzenia</span>
        <template v-if="device">
          <Button label="Edytuj" icon="pi pi-pencil" outlined severity="secondary" size="small" @click="edit" />
          <Button
            icon="pi pi-ellipsis-v"
            text
            rounded
            severity="secondary"
            aria-label="Więcej akcji"
            aria-haspopup="true"
            @click="actions?.openMenu($event, device)"
          />
        </template>
      </div>
    </template>

    <div v-if="!device" class="p-5">
      <Skeleton v-if="detailQuery.isFetching.value" height="12rem" />
      <p v-else class="text-sm" :class="mutedClass">Nie znaleziono urządzenia.</p>
    </div>

    <div v-else class="flex flex-col gap-5 p-4 text-surface-900 md:px-6 md:py-5 dark:text-surface-0">
      <div class="flex flex-col gap-4 md:flex-row">
        <DeviceThumb :src="device.imageUrl" :alt="device.name" class="h-48 w-full rounded-xl md:h-32 md:w-40" />
        <div class="flex min-w-0 flex-col gap-1.5">
          <span class="text-[13px] font-medium" :class="mutedClass">{{ deviceTypeLabel(device) || '—' }}</span>
          <h2 class="text-xl font-bold leading-tight wrap-break-word">{{ device.name }}</h2>
          <div class="flex flex-wrap gap-1.5">
            <Tag :value="deviceChip(device).label" :severity="deviceChip(device).severity" class="text-xs" />
            <button v-if="computer" type="button" @click="openComputers">
              <Tag :value="`W komputerze: ${computer.name}`" severity="info" class="text-xs" />
            </button>
          </div>
          <b class="text-lg tabular-nums">{{ UtilsService.formatCurrency(device.purchaseAmount) }}</b>
        </div>
      </div>

      <dl class="grid grid-cols-3 gap-2">
        <div
          v-for="fact in [
            ['Sklep', device.firm?.name ?? '—'],
            ['Data zakupu', date(device.purchaseDate)],
            ['Używane', used],
          ]"
          :key="fact[0]"
          class="flex flex-col rounded-lg bg-surface-100 px-3 py-2 dark:bg-surface-800"
        >
          <dt class="text-xs" :class="mutedClass">{{ fact[0] }}</dt>
          <dd class="text-sm font-semibold">{{ fact[1] }}</dd>
        </div>
      </dl>

      <p v-if="device.sellDate" class="text-sm">
        Sprzedane <b>{{ date(device.sellDate) }}</b>
        <template v-if="Number(device.sellAmount) > 0">
          za <b>{{ UtilsService.formatCurrency(device.sellAmount) }}</b>
        </template>
      </p>

      <section class="flex flex-col gap-2">
        <h3 :class="headingClass">Gwarancja i ubezpieczenie</h3>
        <div v-for="period in periods" :key="period.label" class="flex flex-col gap-1">
          <p v-if="!period.end" class="text-[13px]" :class="mutedClass">{{ period.label }} – brak</p>
          <template v-else>
            <div class="flex justify-between gap-2 text-[13px]">
              <span
                >{{ period.label }} do <b>{{ date(period.end) }}</b></span
              >
              <b
                :class="
                  period.days! < 0
                    ? mutedClass
                    : period.days! <= EXPIRING_DAYS
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-green-700 dark:text-green-400'
                "
              >
                {{
                  period.days! < 0
                    ? 'minęła'
                    : `zostało ${period.days} ${UtilsService.pluralPl(period.days!, 'dzień', 'dni', 'dni')}`
                }}
              </b>
            </div>
            <span class="block h-2 overflow-hidden rounded-full bg-surface-100 dark:bg-surface-800">
              <span
                class="block h-full rounded-full"
                :class="
                  period.days! < 0 ? 'bg-surface-400' : period.days! <= EXPIRING_DAYS ? 'bg-amber-500' : 'bg-green-500'
                "
                :style="{ width: `${period.progress}%` }"
              />
            </span>
          </template>
        </div>
      </section>

      <section class="flex flex-col">
        <h3 :class="headingClass" class="pb-1">Parametry</h3>
        <p v-if="details.length === 0" class="text-[13px]" :class="mutedClass">Brak parametrów.</p>
        <div
          v-for="[key, value] in details"
          :key="key"
          class="grid grid-cols-[10rem_minmax(0,1fr)] gap-3 border-t border-surface-100 py-1.5 text-[13px] dark:border-surface-800"
        >
          <span :class="mutedClass">{{ key }}</span>
          <span class="whitespace-pre-line font-medium wrap-break-word">{{ value || '—' }}</span>
        </div>
      </section>

      <section class="flex flex-col">
        <div class="flex items-center pb-1">
          <h3 :class="headingClass" class="flex-1">Pliki · {{ files.length }}</h3>
          <Button label="Wgraj pliki" icon="pi pi-upload" text size="small" @click="actions?.upload(device)" />
        </div>
        <div
          v-for="(file, index) in files"
          :key="file.id"
          class="flex items-center gap-2.5 border-t border-surface-100 py-1.5 text-[13px] dark:border-surface-800"
        >
          <i :class="FileService.getFileIcon(file.type)" class="shrink-0" aria-hidden="true" />
          <button
            type="button"
            class="min-w-0 flex-1 truncate text-left font-medium text-primary"
            @click="preview(index)"
          >
            {{ file.name }}
          </button>
          <span class="shrink-0" :class="mutedClass">{{ FileService.formatFileSize(file.size) }}</span>
          <a :href="file.url" target="_blank" rel="noopener noreferrer" aria-label="Otwórz w nowej karcie" class="p-1">
            <i class="pi pi-external-link" aria-hidden="true" />
          </a>
        </div>
      </section>

      <section v-if="device.otherInfo?.trim()" class="flex flex-col gap-1">
        <h3 :class="headingClass">Notatki</h3>
        <p class="whitespace-pre-wrap text-[13px] leading-relaxed">{{ device.otherInfo }}</p>
      </section>
    </div>
  </Drawer>
</template>
