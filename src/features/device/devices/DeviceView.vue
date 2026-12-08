<script setup lang="ts">
  import { COMPONENT_OPTIONS, hasComponentField } from '@/features/device/devices/deviceComponent';
  import { computerLocation } from '@/features/device/computers/computerModel';
  import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
  import moment from 'moment';
  import { useRoute, useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import TheMenuDevice from '@/features/device/_shared/TheMenuDevice.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import AddFirmDialog from '@/components/share/AddFirmDialog.vue';
  import NamedEntityAutoComplete from '@/features/finance/_shared/NamedEntityAutoComplete.vue';
  import { useFirmsStore } from '@/stores/firms';
  import { useAuthorizationStore } from '@/stores/authorization';
  import type { Firm } from '@/types/Firm';
  import type { Device, DeviceType } from '@/features/device/devices/types';
  import { cloneDevice } from '@/features/device/_shared/cloneEntities';
  import { useDeviceQuery, useDeviceTypesQuery } from '@/features/device/devices/queries/useDevicesQueries';
  import {
    useCreateDeviceMutation,
    useCreateDeviceTypeMutation,
    useUpdateDeviceMutation,
  } from '@/features/device/devices/queries/useDevicesMutations';
  import { useComputersListQuery } from '@/features/device/computers/queries/useComputersQueries';
  import { computersByDeviceId, daysUntil } from '@/features/device/devices/deviceStatus';
  import { UtilsService } from '@/service/UtilsService';
  import DeviceThumb from '@/features/device/devices/DeviceThumb.vue';
  import DeviceActions from '@/features/device/devices/DeviceActions.vue';
  import DeviceFilesField from '@/features/device/devices/form/DeviceFilesField.vue';
  import DeviceParamsField from '@/features/device/devices/form/DeviceParamsField.vue';
  import DeviceAiPanel from '@/features/device/devices/form/DeviceAiPanel.vue';
  import type { AiRow } from '@/features/device/devices/form/deviceAi';
  import {
    duplicateParamKeys,
    paramRow,
    paramsToMap,
    type ParamRow,
  } from '@/features/device/devices/form/deviceParams';

  /** Formularz urządzenia (nowe i edycja). Pasek zapisu na dole; na telefonie własny nagłówek „←”. */
  const route = useRoute();
  const router = useRouter();
  const toast = useToast();
  const firmStore = useFirmsStore();
  const authorizationStore = useAuthorizationStore();

  const isEdit = computed(() => route.params.isEdit === 'true');
  const deviceId = computed(() => Number(route.params.deviceId));

  const deviceQuery = useDeviceQuery(deviceId, isEdit);
  const typesQuery = useDeviceTypesQuery();
  const computersQuery = useComputersListQuery(computed(() => authorizationStore.hasAccessComputer));
  const createMutation = useCreateDeviceMutation();
  const updateMutation = useUpdateDeviceMutation();
  const createTypeMutation = useCreateDeviceTypeMutation();

  const emptyDevice = (): Device => ({
    id: 0,
    deviceType: null,
    componentType: null,
    firm: null,
    name: '',
    purchaseDate: new Date(),
    purchaseAmount: 0,
    sellDate: null,
    sellAmount: 0,
    warrantyEndDate: null,
    insuranceEndDate: null,
    otherInfo: '',
    activeStatus: 'ACTIVE',
    details: new Map(),
    imageUrl: '',
    files: [],
  });

  /** Cały zapis: wgrywanie plików i zapis urządzenia. */
  const saving = ref(false);
  const device = ref<Device>(emptyDevice());
  const params = ref<ParamRow[]>([]);
  const submitted = ref(false);
  const showSale = ref(false);
  const filesField = ref<InstanceType<typeof DeviceFilesField> | null>(null);

  function fill(source: Device) {
    device.value = source;
    params.value = [...source.details.entries()].map(([key, value]) => paramRow(key, value));
    showSale.value = !!source.sellDate;
    submitted.value = false;
  }

  // ===== Uzupełnij z AI =====
  const aiPanel = ref<InstanceType<typeof DeviceAiPanel> | null>(null);
  const aiOpen = ref(false);
  const aiParamsOnly = ref(false);
  /** Nowe urządzenie ma panel rozwinięty; w edycji zwinięty, chyba że wejście z „Uzupełnij parametry z AI”. */
  function resetAi() {
    aiPanel.value?.clear();
    aiParamsOnly.value = route.query.ai === 'params';
    aiOpen.value = !isEdit.value || aiParamsOnly.value;
  }

  // Inne urządzenie w tym samym komponencie (np. „Dodaj” podczas edycji) - czysty formularz.
  let filledFor = '';
  watch(
    () => [route.params.isEdit, route.params.deviceId, deviceQuery.data.value] as const,
    () => {
      if (route.name !== 'Device') return;
      const key = `${route.params.isEdit}-${route.params.deviceId}`;
      if (key !== filledFor) {
        if (!saving.value) filesField.value?.discardUploads();
        filledFor = '';
        fill(emptyDevice());
        resetAi();
        if (!isEdit.value) filledFor = key;
      }
      // Dane z serwera wstawiamy raz - odświeżenie w tle nie może nadpisać wpisanych zmian.
      const data = deviceQuery.data.value;
      if (isEdit.value && filledFor !== key && data?.id === deviceId.value) {
        fill(cloneDevice(data));
        filledFor = key;
      }
    },
    { immediate: true }
  );

  const loading = computed(() => isEdit.value && device.value.id !== deviceId.value);

  onMounted(() => {
    if (firmStore.firms.length === 0) void firmStore.getFirmsFromDb();
  });

  // ===== Daty =====
  const today = () => new Date();
  const yesterday = () => moment().subtract(1, 'day').toDate();
  const isSameDay = (a: Date | null, b: Date) => !!a && moment(a).isSame(b, 'day');

  const warrantyBase = computed(() => moment(device.value.purchaseDate ?? new Date()));
  const afterYears = (years: number) => warrantyBase.value.clone().add(years, 'years').toDate();

  function endHint(end: Date | null, ended: string): string {
    const days = daysUntil(end);
    if (days == null) return '';
    return days < 0 ? ended : `Zostało ${days} ${UtilsService.pluralPl(days, 'dzień', 'dni', 'dni')}`;
  }

  // Sprzedane = nieaktywne.
  function onSellDate(value: unknown) {
    device.value.sellDate = value instanceof Date ? value : null;
    if (device.value.sellDate) device.value.activeStatus = 'INACTIVE';
  }

  // ===== Rodzaj i sklep =====
  const deviceTypes = computed(() => typesQuery.data.value ?? []);

  async function addType(name: string) {
    try {
      device.value.deviceType = (await createTypeMutation.mutateAsync({ id: 0, name })) as DeviceType;
    } catch (error) {
      showError(error, 'Nie dodano rodzaju urządzenia.');
    }
  }

  const showFirmDialog = ref(false);
  const newFirmName = ref('');
  function openAddFirm(name: string) {
    newFirmName.value = name;
    showFirmDialog.value = true;
  }
  async function addFirm(firm: Firm) {
    showFirmDialog.value = false;
    try {
      await firmStore.addFirmDb(firm);
      device.value.firm = firmStore.firms[firmStore.firms.length - 1] ?? null;
    } catch (error) {
      showError(error, 'Nie dodano firmy.');
    }
  }

  async function applyAi(rows: AiRow[], files: File[]) {
    filesField.value?.addFiles(files);
    for (const row of rows) {
      if (row.field === null) {
        const key = UtilsService.matchKey(row.label);
        const existing = params.value.find(p => UtilsService.matchKey(p.key) === key);
        if (existing) existing.value = row.value;
        else params.value.push(paramRow(row.label, row.value));
      } else if (row.field === 'name') device.value.name = row.value;
      else if (row.field === 'purchaseAmount') device.value.purchaseAmount = Number(row.value);
      else if (row.field === 'deviceType') {
        const type = deviceTypes.value.find(t => t.name === row.value);
        if (type) device.value.deviceType = type;
        else await addType(row.value);
      } else if (row.field === 'firm') {
        const firm = firmStore.firms.find(f => f.name === row.value);
        if (firm) device.value.firm = firm;
        else openAddFirm(row.value); // firma wymaga potwierdzenia danych w oknie
      } else device.value[row.field] = moment(row.value).toDate();
    }
  }

  // ===== Walidacja i zapis =====
  const errors = computed(() => ({
    name: !device.value.name.trim(),
    type: !device.value.deviceType?.id,
    firm: !device.value.firm?.id,
    date: !device.value.purchaseDate,
    amount: !(device.value.purchaseAmount > 0),
  }));
  const invalid = (field: keyof typeof errors.value) => submitted.value && errors.value[field];

  function showError(error: unknown, detail: string) {
    const reason = error as AxiosError<{ message?: string }>;
    toast.add({ severity: 'error', summary: 'Błąd', detail: reason.response?.data?.message ?? detail, life: 5000 });
  }

  const ADD_ANOTHER_KEY = 'deviceFormAddAnother';
  const addAnother = ref(localStorage.getItem(ADD_ANOTHER_KEY) === 'true');
  watch(addAnother, value => localStorage.setItem(ADD_ANOTHER_KEY, String(value)));

  // Zdjęcie wybrane z jeszcze niewgranego pliku ma adres `blob:` - w polu adresu go nie pokazujemy.
  const imageFromFile = computed(() => !!device.value.imageUrl?.startsWith('blob:')); // z API bywa null
  const imageAddress = computed({
    get: () => (imageFromFile.value ? '' : (device.value.imageUrl ?? '')),
    set: value => (device.value.imageUrl = value ?? ''),
  });
  function onFileRemoved(url: string) {
    if (url.startsWith('blob:') && device.value.imageUrl === url) device.value.imageUrl = '';
  }

  function goBack() {
    if ((window.history.state as { back?: unknown } | null)?.back) router.back();
    else void router.push({ name: 'Devices' });
  }

  async function save() {
    if (saving.value) return;
    submitted.value = true;
    if (Object.values(errors.value).some(Boolean) || duplicateParamKeys(params.value).length) {
      toast.add({ severity: 'warn', summary: 'Uzupełnij formularz', life: 4000 });
      return;
    }
    const payload: Device = { ...device.value, details: paramsToMap(params.value) };
    // Zmiana rodzaju na inny niż desktop czyści ukryte pole.
    if (!hasComponentField(payload.deviceType)) payload.componentType = null;
    const field = filesField.value!;
    saving.value = true;
    try {
      const { files, urls } = await field.uploadPending();
      payload.files = files;
      payload.imageUrl = urls.get(payload.imageUrl) ?? payload.imageUrl;
      if (mounted) device.value.imageUrl = payload.imageUrl;
      if (isEdit.value) await updateMutation.mutateAsync(payload);
      else await createMutation.mutateAsync(payload);
    } catch (error) {
      showError(error, 'Nie zapisano urządzenia.');
      if (!mounted) field.discardUploads();
      return;
    } finally {
      saving.value = false;
    }
    field.keepUploads();
    toast.add({ severity: 'success', summary: 'Zapisano urządzenie', detail: payload.name, life: 3000 });
    // Formularz opuszczony w trakcie zapisu - nie ruszamy nawigacji.
    if (!mounted) return;
    if (!isEdit.value && addAnother.value) {
      // Zostają rodzaj, sklep i data - kolejny zakup z tej samej faktury.
      const { deviceType, firm, purchaseDate } = device.value;
      fill({ ...emptyDevice(), deviceType, firm, purchaseDate });
      resetAi();
    } else goBack();
  }

  // Wyjście bez zapisu (Anuluj, „wstecz”, menu). Trwający zapis dokańczamy.
  let mounted = true;
  onBeforeUnmount(() => {
    mounted = false;
    if (!saving.value) filesField.value?.discardUploads();
  });

  const actions = ref<InstanceType<typeof DeviceActions> | null>(null);
  const computer = computed(() => computersByDeviceId(computersQuery.data.value ?? []).get(device.value.id));
  const title = computed(() => (isEdit.value ? 'Edycja urządzenia' : 'Nowe urządzenie'));

  const cardClass =
    'flex flex-col gap-3 rounded-xl border border-surface-200 bg-surface-0 p-4 md:p-5 dark:border-surface-700 dark:bg-surface-900';
  const headingClass = 'text-base font-bold';
  const labelClass = 'text-sm font-semibold text-surface-700 dark:text-surface-300';
  const errorClass = 'text-xs text-red-600 dark:text-red-400';
  const mutedClass = 'text-surface-600 dark:text-surface-400';
</script>

<template>
  <AddFirmDialog
    v-model:visible="showFirmDialog"
    :default-name="newFirmName"
    @save="addFirm"
    @cancel="showFirmDialog = false"
  />
  <DeviceActions ref="actions" @deleted="router.push({ name: 'Devices' })" />

  <MainPageShell>
    <template #top>
      <TheMenuDevice />
      <header
        class="flex h-14 items-center gap-1 border-b border-surface-200 bg-surface-0 px-2 md:hidden dark:border-surface-700 dark:bg-surface-900"
      >
        <Button icon="pi pi-arrow-left" text rounded severity="secondary" aria-label="Wstecz" @click="goBack" />
        <span class="font-semibold text-surface-900 dark:text-surface-0">{{ title }}</span>
      </header>
    </template>

    <form class="mx-auto w-full max-w-6xl p-4 text-surface-900 md:p-6 dark:text-surface-0" @submit.prevent="save">
      <div class="mb-4 hidden items-center gap-3 md:flex">
        <Button icon="pi pi-arrow-left" outlined rounded severity="secondary" aria-label="Wróć" @click="goBack" />
        <h1 class="text-2xl font-bold">{{ title }}</h1>
      </div>

      <Skeleton v-if="loading" height="24rem" />

      <div v-show="!loading" class="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div class="flex min-w-0 flex-col gap-4">
          <DeviceAiPanel
            ref="aiPanel"
            v-model:open="aiOpen"
            v-model:params-only="aiParamsOnly"
            :device="device"
            :params="params"
            :is-new="!isEdit"
            :known-types="deviceTypes.map(t => t.name)"
            :known-firms="firmStore.firms.map(f => f.name)"
            @apply="applyAi"
          />

          <section :class="cardClass">
            <h2 :class="headingClass">Zakup</h2>
            <div class="flex flex-col gap-1">
              <label for="device-name" :class="labelClass">Nazwa</label>
              <InputText id="device-name" v-model="device.name" maxlength="200" :invalid="invalid('name')" />
              <small v-if="invalid('name')" :class="errorClass">Pole jest wymagane.</small>
            </div>
            <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div class="flex min-w-0 flex-col gap-1">
                <label for="device-type" :class="labelClass">Rodzaj</label>
                <NamedEntityAutoComplete
                  v-model="device.deviceType"
                  input-id="device-type"
                  :options="deviceTypes"
                  add-label="rodzaj"
                  :invalid="invalid('type')"
                  :loading="typesQuery.isFetching.value"
                  @add="addType"
                />
                <small v-if="invalid('type')" :class="errorClass">Pole jest wymagane.</small>
              </div>
              <div v-if="hasComponentField(device.deviceType)" class="flex min-w-0 flex-col gap-1">
                <label for="device-component" :class="labelClass">Podzespół</label>
                <Select
                  v-model="device.componentType"
                  input-id="device-component"
                  :options="COMPONENT_OPTIONS"
                  option-label="label"
                  option-value="value"
                  placeholder="— żaden"
                  show-clear
                  fluid
                />
                <small class="text-surface-600 dark:text-surface-400">
                  Dzięki temu urządzenie trafi na listę właściwego slotu.
                </small>
              </div>
              <div class="flex min-w-0 flex-col gap-1">
                <label for="device-firm" :class="labelClass">Sklep</label>
                <NamedEntityAutoComplete
                  v-model="device.firm"
                  input-id="device-firm"
                  :options="firmStore.firms"
                  add-label="firmę"
                  :invalid="invalid('firm')"
                  :loading="firmStore.loadingFirms"
                  @add="openAddFirm"
                />
                <small v-if="invalid('firm')" :class="errorClass">Pole jest wymagane.</small>
              </div>
              <div class="flex min-w-0 flex-col gap-1">
                <label for="device-date" :class="labelClass">Data zakupu</label>
                <DatePicker
                  v-model="device.purchaseDate"
                  input-id="device-date"
                  date-format="dd.mm.yy"
                  show-icon
                  :invalid="invalid('date')"
                />
                <div class="flex gap-1.5">
                  <Button
                    v-for="day in [
                      { label: 'Dziś', date: today() },
                      { label: 'Wczoraj', date: yesterday() },
                    ]"
                    :key="day.label"
                    :label="day.label"
                    size="small"
                    rounded
                    :outlined="!isSameDay(device.purchaseDate, day.date)"
                    :severity="isSameDay(device.purchaseDate, day.date) ? undefined : 'secondary'"
                    @click="device.purchaseDate = day.date"
                  />
                </div>
                <small v-if="invalid('date')" :class="errorClass">Pole jest wymagane.</small>
              </div>
              <div class="flex min-w-0 flex-col gap-1">
                <label for="device-amount" :class="labelClass">Kwota</label>
                <InputNumber
                  v-model="device.purchaseAmount"
                  input-id="device-amount"
                  mode="currency"
                  currency="PLN"
                  locale="pl-PL"
                  :invalid="invalid('amount')"
                  fluid
                  @focus="UtilsService.selectText"
                />
                <small v-if="invalid('amount')" :class="errorClass">Podaj kwotę.</small>
              </div>
            </div>
          </section>

          <section :class="cardClass">
            <h2 :class="headingClass">Gwarancja i ubezpieczenie</h2>
            <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div
                v-for="field in [
                  { key: 'warrantyEndDate', label: 'Gwarancja do', years: [1, 2, 3, 5], ended: 'Gwarancja minęła' },
                  {
                    key: 'insuranceEndDate',
                    label: 'Ubezpieczenie do',
                    years: [1, 2, 3],
                    ended: 'Ubezpieczenie minęło',
                  },
                ] as const"
                :key="field.key"
                class="flex min-w-0 flex-col gap-1"
              >
                <label :for="field.key" :class="labelClass">{{ field.label }}</label>
                <DatePicker
                  v-model="device[field.key]"
                  :input-id="field.key"
                  date-format="dd.mm.yy"
                  show-icon
                  show-button-bar
                  placeholder="brak"
                />
                <div class="flex flex-wrap gap-1.5">
                  <Button
                    v-for="years in field.years"
                    :key="years"
                    :label="`+${years} ${UtilsService.pluralPl(years, 'rok', 'lata', 'lat')}`"
                    size="small"
                    rounded
                    :outlined="!isSameDay(device[field.key], afterYears(years))"
                    :severity="isSameDay(device[field.key], afterYears(years)) ? undefined : 'secondary'"
                    @click="device[field.key] = afterYears(years)"
                  />
                  <Button
                    label="Brak"
                    size="small"
                    rounded
                    outlined
                    severity="secondary"
                    @click="device[field.key] = null"
                  />
                </div>
                <small :class="mutedClass">{{ endHint(device[field.key], field.ended) }}</small>
              </div>
            </div>
          </section>

          <section :class="cardClass">
            <h2 :class="headingClass">Parametry</h2>
            <DeviceParamsField v-model="params" />
          </section>

          <section :class="cardClass">
            <h2 :class="headingClass">Pliki · {{ device.files.length }}</h2>
            <DeviceFilesField
              ref="filesField"
              v-model="device.files"
              @set-image="device.imageUrl = $event"
              @removed="onFileRemoved"
            />
          </section>

          <section :class="cardClass">
            <div class="flex items-center gap-2">
              <h2 :class="headingClass" class="flex-1">Sprzedaż</h2>
              <Button
                :label="showSale ? 'Zwiń' : 'Oznacz jako sprzedane'"
                outlined
                severity="secondary"
                size="small"
                :aria-expanded="showSale"
                @click="showSale = !showSale"
              />
            </div>
            <div v-if="showSale" class="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div class="flex min-w-0 flex-col gap-1">
                <label for="sell-date" :class="labelClass">Data sprzedaży</label>
                <DatePicker
                  :model-value="device.sellDate"
                  input-id="sell-date"
                  date-format="dd.mm.yy"
                  show-icon
                  show-button-bar
                  @update:model-value="onSellDate"
                />
                <small :class="mutedClass">Data sprzedaży ustawia status „Nieaktywne”.</small>
              </div>
              <div class="flex min-w-0 flex-col gap-1">
                <label for="sell-amount" :class="labelClass">Kwota sprzedaży</label>
                <InputNumber
                  v-model="device.sellAmount"
                  input-id="sell-amount"
                  mode="currency"
                  currency="PLN"
                  locale="pl-PL"
                  fluid
                  @focus="UtilsService.selectText"
                />
              </div>
            </div>
          </section>

          <section :class="cardClass">
            <label for="device-notes" :class="headingClass">Notatki</label>
            <Textarea id="device-notes" v-model="device.otherInfo" rows="3" auto-resize />
          </section>
        </div>

        <aside :class="cardClass">
          <DeviceThumb :src="device.imageUrl" :alt="device.name" class="h-44 w-full rounded-lg" />
          <label for="device-image" :class="labelClass">Adres zdjęcia</label>
          <InputText
            id="device-image"
            v-model="imageAddress"
            maxlength="2000"
            :placeholder="imageFromFile ? 'z dodanego pliku' : 'https://…'"
          />
          <div class="flex items-center justify-between text-[13px]">
            <label for="device-active" :class="mutedClass">Aktywne</label>
            <ToggleSwitch
              v-model="device.activeStatus"
              input-id="device-active"
              true-value="ACTIVE"
              false-value="INACTIVE"
            />
          </div>
          <div v-if="computer" class="flex justify-between gap-2 text-[13px]">
            <span :class="mutedClass">W komputerze</span>
            <router-link :to="computerLocation(computer)" class="font-semibold text-primary">{{
              computer.name
            }}</router-link>
          </div>
        </aside>
      </div>
    </form>

    <template #bottom>
      <div class="border-t border-surface-200 bg-surface-0 px-4 py-3 dark:border-surface-700 dark:bg-surface-900">
        <div class="mx-auto flex max-w-6xl flex-wrap items-center gap-2">
          <Button
            v-if="isEdit && !loading"
            label="Usuń urządzenie"
            severity="danger"
            text
            @click="actions?.remove(device)"
          />
          <label v-else-if="!isEdit" class="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox v-model="addAnother" binary input-id="device-add-another" />
            <span class="text-surface-700 dark:text-surface-300">Po zapisie dodaj kolejne</span>
          </label>
          <span class="flex-1" />
          <Button
            label="Anuluj"
            text
            severity="secondary"
            class="hidden md:inline-flex"
            :disabled="saving"
            @click="goBack"
          />
          <Button
            :label="isEdit ? 'Zapisz zmiany' : 'Zapisz urządzenie'"
            :loading="saving"
            :disabled="loading"
            class="h-11 max-md:w-full md:h-auto"
            @click="save"
          />
        </div>
      </div>
    </template>
  </MainPageShell>
</template>
