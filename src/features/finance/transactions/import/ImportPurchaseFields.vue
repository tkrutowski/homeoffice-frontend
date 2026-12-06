<script setup lang="ts">
  /**
   * Pola zakupu kartą z importu: karta i firma, a pod „Nazwa, data, kwota, osoba, info” reszta pól.
   * Edytuje wiersz w store importu (po `rowKey`).
   */
  import { computed, ref } from 'vue';
  import moment from 'moment';
  import { storeToRefs } from 'pinia';
  import NamedEntityAutoComplete from '@/features/finance/_shared/NamedEntityAutoComplete.vue';
  import AddFirmDialog from '@/components/share/AddFirmDialog.vue';
  import { useBankCsvImportStore } from '@/features/finance/transactions/bankCsvImport.store';
  import { useFirmsStore } from '@/stores/firms';
  import { useUsersStore } from '@/stores/users';
  import { useQuickAddTransactionDictionaries } from '@/features/finance/transactions/useQuickAddTransactionDictionaries';
  import { findOtherFirmId } from '@/features/finance/transactions/import/importRows';
  import { dialogLabelClass } from '@/config/dialogPt';
  import { ptDatePickerField, ptFieldInputText } from '@/config/formFieldPt';
  import type { Card } from '@/features/finance/cards/types';
  import type { Firm } from '@/types/Firm';

  const props = defineProps<{ rowKey: string; idPrefix: string; cards: Card[] }>();

  const store = useBankCsvImportStore();
  const { purchaseRows } = storeToRefs(store);
  const firmStore = useFirmsStore();
  const usersStore = useUsersStore();
  const { showNewFirmModal, createFirm } = useQuickAddTransactionDictionaries();

  const row = computed(() => purchaseRows.value.find(r => r._rowKey === props.rowKey) ?? null);
  const showDetails = ref(false);
  const newFirmName = ref('');

  const otherFirmId = computed(() => findOtherFirmId(firmStore.firms));
  const isOtherFirm = computed(
    () => !!row.value && otherFirmId.value !== null && row.value.idFirm === otherFirmId.value
  );
  const cardMissing = computed(() => !!row.value && !props.cards.some(c => c.id === row.value!.idCard));

  /** Aktywne karty + karta wiersza (gdyby była nieaktywna). */
  const cardOptions = computed(() =>
    props.cards
      .filter(c => c.activeStatus === 'ACTIVE' || c.id === row.value?.idCard)
      .sort((a, b) => a.name.localeCompare(b.name, 'pl'))
  );

  const firm = computed<Firm | null>({
    get: () => (row.value ? (firmStore.getFirm(row.value.idFirm) ?? null) : null),
    set: f => {
      if (row.value) row.value.idFirm = f?.id ?? 0;
    },
  });

  const date = computed<Date | null>({
    get: () => {
      const d = moment(row.value?.purchaseDate, 'YYYY-MM-DD', true);
      return d.isValid() ? d.toDate() : null;
    },
    set: d => {
      if (row.value) row.value.purchaseDate = d ? moment(d).format('YYYY-MM-DD') : '';
    },
  });

  const userOptions = computed(() =>
    usersStore.userNames.map(u => ({ id: u.id, label: `${u.firstName} ${u.lastName}` }))
  );

  function openAddFirm(text: string) {
    newFirmName.value = text;
    showNewFirmModal.value = true;
  }
  async function onNewFirm(f: Firm) {
    showNewFirmModal.value = false;
    const created = await createFirm(f);
    if (created) firm.value = created;
  }
</script>

<template>
  <AddFirmDialog
    v-model:visible="showNewFirmModal"
    :default-name="newFirmName"
    @save="onNewFirm"
    @cancel="showNewFirmModal = false"
  />

  <div v-if="row" class="flex flex-col gap-3">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div class="flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" :for="`${idPrefix}-card`">
          Karta <span class="text-red-600 dark:text-red-400" aria-hidden="true">*</span>
        </label>
        <Select
          v-model="row.idCard"
          :input-id="`${idPrefix}-card`"
          :options="cardOptions"
          option-label="name"
          option-value="id"
          placeholder="Wybierz kartę"
          :invalid="cardMissing"
          class="min-h-11 w-full"
        />
      </div>
      <div class="flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" :for="`${idPrefix}-firm`">
          Firma
          <span v-if="isOtherFirm" class="font-normal text-amber-700 dark:text-amber-400"
            >- nierozpoznana („Inne”)</span
          >
        </label>
        <div :class="isOtherFirm ? 'rounded-lg ring-1 ring-amber-500' : ''">
          <NamedEntityAutoComplete
            v-model="firm"
            :input-id="`${idPrefix}-firm`"
            :options="firmStore.firms"
            add-label="firmę"
            placeholder="Wpisz albo wybierz firmę"
            :invalid="!row.idFirm"
            :loading="firmStore.loadingFirms"
            @add="openAddFirm"
          />
        </div>
      </div>
    </div>

    <button
      type="button"
      class="flex items-center gap-2 self-start text-sm font-semibold text-surface-800 hover:text-primary dark:text-surface-200"
      :aria-expanded="showDetails"
      @click="showDetails = !showDetails"
    >
      <i :class="showDetails ? 'pi pi-chevron-down' : 'pi pi-chevron-right'" class="text-xs" aria-hidden="true" />
      Nazwa, data, kwota, osoba, info
    </button>
    <div v-if="showDetails" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="col-span-2 flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" :for="`${idPrefix}-name`">Nazwa</label>
        <InputText :id="`${idPrefix}-name`" v-model="row.name" :pt="ptFieldInputText" />
      </div>
      <div class="flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" :for="`${idPrefix}-date`">Data zakupu</label>
        <DatePicker
          v-model="date"
          :input-id="`${idPrefix}-date`"
          date-format="dd.mm.yy"
          fluid
          :pt="ptDatePickerField"
        />
      </div>
      <div class="flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" :for="`${idPrefix}-amount`">Kwota</label>
        <InputText
          :id="`${idPrefix}-amount`"
          v-model="row.amount"
          inputmode="decimal"
          class="text-right"
          :pt="ptFieldInputText"
        />
      </div>
      <div class="col-span-2 flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" :for="`${idPrefix}-user`">Osoba</label>
        <Select
          v-model="row.idUser"
          :input-id="`${idPrefix}-user`"
          :options="userOptions"
          option-label="label"
          option-value="id"
          class="w-full"
        />
      </div>
      <div class="col-span-2 flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" :for="`${idPrefix}-info`">Info</label>
        <InputText :id="`${idPrefix}-info`" v-model="row.otherInfo" :pt="ptFieldInputText" />
      </div>
    </div>
  </div>
</template>
