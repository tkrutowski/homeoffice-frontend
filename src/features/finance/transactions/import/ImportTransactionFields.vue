<script setup lang="ts">
  /**
   * Pola transakcji z importu (karta „Do sprawdzenia”, rozwinięty wiersz „Gotowe”, arkusz na telefonie): firma,
   * etykiety, kategoria jako pigułki (najczęstsze dla firmy) + „Więcej…”, a pod „Kwota, data, opis…” reszta pól.
   * Edytuje wiersz w store importu (po `rowKey`).
   */
  import { computed, ref } from 'vue';
  import moment from 'moment';
  import { storeToRefs } from 'pinia';
  import NamedEntityAutoComplete from '@/features/finance/_shared/NamedEntityAutoComplete.vue';
  import QuickAddTransactionDialogs from '@/features/finance/transactions/QuickAddTransactionDialogs.vue';
  import { useBankCsvImportStore } from '@/features/finance/transactions/bankCsvImport.store';
  import { useFirmsStore } from '@/stores/firms';
  import { useUsersStore } from '@/stores/users';
  import { useTransactionLabelsQuery } from '@/features/finance/transactions/queries/useTransactionsQueries';
  import { useQuickAddTransactionDictionaries } from '@/features/finance/transactions/useQuickAddTransactionDictionaries';
  import {
    rememberRecentLabels,
    sortLabelsByRecent,
    useCategorySuggestions,
  } from '@/features/finance/transactions/useCategorySuggestions';
  import { findOtherFirmId, transactionFlow } from '@/features/finance/transactions/import/importRows';
  import { getCategoryDisplay } from '@/config/transactionCategoryIcons';
  import { dialogLabelClass } from '@/config/dialogPt';
  import { ptDatePickerField, ptFieldInputText } from '@/config/formFieldPt';
  import { UtilsService } from '@/service/UtilsService';
  import {
    TransactionType,
    type TransactionCategoryCreatePayload,
    type TransactionCategoryDto,
    type TransactionCategoryType,
  } from '@/features/finance/transactions/types';
  import type { Firm } from '@/types/Firm';

  const props = defineProps<{ rowKey: string; idPrefix: string }>();

  const store = useBankCsvImportStore();
  const { transactionRows } = storeToRefs(store);
  const firmStore = useFirmsStore();
  const usersStore = useUsersStore();
  const labelsQuery = useTransactionLabelsQuery();
  const { showNewFirmModal, showNewCategoryModal, showNewLabelModal, createFirm, createCategory, createLabel } =
    useQuickAddTransactionDictionaries();

  const row = computed(() => transactionRows.value.find(r => r._rowKey === props.rowKey) ?? null);
  const showDetails = ref(false);
  const newFirmName = ref('');
  const newCategoryType = ref<TransactionCategoryType>('EXPENSE');

  const flow = computed(() => (row.value ? transactionFlow(row.value) : 'EXPENSE'));
  const otherFirmId = computed(() => findOtherFirmId(firmStore.firms));
  const isOtherFirm = computed(
    () => !!row.value && otherFirmId.value !== null && row.value.idFirm === otherFirmId.value
  );

  const firm = computed<Firm | null>({
    get: () => (row.value ? (firmStore.getFirm(row.value.idFirm) ?? null) : null),
    set: f => {
      if (row.value) row.value.idFirm = f?.id ?? 0;
    },
  });

  const category = computed<TransactionCategoryDto | null>({
    get: () => row.value?.transactionCategory ?? null,
    set: c => {
      if (row.value) row.value.transactionCategory = c;
    },
  });

  const { typeCategories, pillCategories, loadingCategories } = useCategorySuggestions(
    flow,
    computed(() => row.value?.idFirm || null),
    category
  );

  const moreCategoryId = computed({
    get: () => category.value?.id ?? null,
    set: (id: number | null) => {
      category.value = typeCategories.value.find(c => c.id === id) ?? null;
    },
  });

  const labelOptions = computed(() => sortLabelsByRecent(labelsQuery.data.value ?? []));
  const labelIds = computed<number[]>({
    get: () => (row.value?.transactionLabel ?? []).map(l => l.id),
    set: ids => {
      if (!row.value) return;
      row.value.transactionLabel = labelOptions.value.filter(l => ids.includes(l.id));
      rememberRecentLabels(ids);
    },
  });

  const date = computed<Date | null>({
    get: () => {
      const d = moment(row.value?.transactionDate, 'YYYY-MM-DD', true);
      return d.isValid() ? d.toDate() : null;
    },
    set: d => {
      if (row.value) row.value.transactionDate = d ? moment(d).format('YYYY-MM-DD') : '';
    },
  });

  const typeOptions = Object.values(TransactionType).map(value => ({
    value,
    label: UtilsService.formatTransactionType(value),
  }));
  const userOptions = computed(() =>
    usersStore.userNames.map(u => ({ id: u.id, label: `${u.firstName} ${u.lastName}` }))
  );

  function openAddFirm(text: string) {
    newFirmName.value = text;
    showNewFirmModal.value = true;
  }
  function openAddCategory() {
    newCategoryType.value = flow.value;
    showNewCategoryModal.value = true;
  }
  async function onNewFirm(f: Firm) {
    showNewFirmModal.value = false;
    const created = await createFirm(f);
    if (created) firm.value = created;
  }
  async function onNewCategory(payload: TransactionCategoryCreatePayload) {
    showNewCategoryModal.value = false;
    const created = await createCategory(payload);
    if (created) category.value = created;
  }
  async function onNewLabel(name: string) {
    showNewLabelModal.value = false;
    const created = await createLabel(name);
    if (created && !labelIds.value.includes(created.id)) labelIds.value = [...labelIds.value, created.id];
  }

  const pillClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary-50 font-semibold text-primary-800 dark:bg-primary-950/40 dark:text-primary-300'
      : 'border-surface-300 bg-surface-0 text-surface-800 hover:border-surface-400 dark:border-surface-600 dark:bg-surface-900 dark:text-surface-200';
  const footerButtonClass =
    'flex w-full items-center gap-2 border-t border-surface-200 px-3 py-2.5 text-left text-sm font-semibold text-primary hover:bg-surface-100 dark:border-surface-700 dark:hover:bg-surface-800';
</script>

<template>
  <QuickAddTransactionDialogs
    v-model:show-firm="showNewFirmModal"
    v-model:show-category="showNewCategoryModal"
    v-model:show-label="showNewLabelModal"
    :firm-name="newFirmName"
    :category-type="newCategoryType"
    @save-firm="onNewFirm"
    @save-category="onNewCategory"
    @save-label="onNewLabel"
  />

  <div v-if="row" class="flex flex-col gap-3">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
      <div class="flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" :for="`${idPrefix}-labels`">Etykiety</label>
        <MultiSelect
          v-model="labelIds"
          :input-id="`${idPrefix}-labels`"
          :options="labelOptions"
          option-label="name"
          option-value="id"
          placeholder="opcjonalnie"
          display="chip"
          filter
          filter-placeholder="Szukaj etykiety"
          reset-filter-on-hide
          :loading="labelsQuery.isFetching.value"
          class="min-h-11 w-full"
        >
          <template #footer>
            <button type="button" :class="footerButtonClass" @click="showNewLabelModal = true">
              <i class="pi pi-plus text-xs" aria-hidden="true" /> Nowa etykieta
            </button>
          </template>
        </MultiSelect>
      </div>
    </div>

    <div class="flex flex-col gap-1.5">
      <span :id="`${idPrefix}-category-label`" :class="dialogLabelClass">
        Kategoria <span class="text-red-600 dark:text-red-400" aria-hidden="true">*</span>
        <span class="font-normal text-surface-600 dark:text-surface-400">
          - {{ flow === 'INCOME' ? 'przychód' : 'wydatek' }}
        </span>
      </span>
      <div role="radiogroup" :aria-labelledby="`${idPrefix}-category-label`" class="flex flex-wrap gap-1.5">
        <button
          v-for="c in pillCategories"
          :key="c.id"
          type="button"
          role="radio"
          :aria-checked="category?.id === c.id"
          class="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors"
          :class="pillClass(category?.id === c.id)"
          @click="category = c"
        >
          <span
            aria-hidden="true"
            class="h-2 w-2 rounded-full"
            :style="{ backgroundColor: getCategoryDisplay(c)?.backgroundColor }"
          />
          {{ c.name }}
        </button>
        <Select
          v-model="moreCategoryId"
          :options="typeCategories"
          option-label="name"
          option-value="id"
          placeholder="Więcej…"
          filter
          filter-placeholder="Szukaj kategorii"
          reset-filter-on-hide
          class="min-h-9 w-36 rounded-full"
          :loading="loadingCategories"
          :pt="{ label: { class: 'py-1.5 text-sm' } }"
        >
          <template #value>Więcej…</template>
          <template #footer>
            <button type="button" :class="footerButtonClass" @click="openAddCategory">
              <i class="pi pi-plus text-xs" aria-hidden="true" /> Nowa kategoria
            </button>
          </template>
        </Select>
      </div>
    </div>

    <button
      type="button"
      class="flex items-center gap-2 self-start text-sm font-semibold text-surface-800 hover:text-primary dark:text-surface-200"
      :aria-expanded="showDetails"
      @click="showDetails = !showDetails"
    >
      <i :class="showDetails ? 'pi pi-chevron-down' : 'pi pi-chevron-right'" class="text-xs" aria-hidden="true" />
      Kwota, data, opis, typ, osoba
    </button>
    <div v-if="showDetails" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="col-span-2 flex min-w-0 flex-col gap-1.5 sm:col-span-4">
        <label :class="dialogLabelClass" :for="`${idPrefix}-desc`">Opis</label>
        <InputText :id="`${idPrefix}-desc`" v-model="row.description" :pt="ptFieldInputText" />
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
      <div class="flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" :for="`${idPrefix}-date`">Data</label>
        <DatePicker
          v-model="date"
          :input-id="`${idPrefix}-date`"
          date-format="dd.mm.yy"
          fluid
          :pt="ptDatePickerField"
        />
      </div>
      <div class="flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" :for="`${idPrefix}-type`">Typ operacji</label>
        <Select
          v-model="row.transactionType"
          :input-id="`${idPrefix}-type`"
          :options="typeOptions"
          option-label="label"
          option-value="value"
          class="w-full"
        />
      </div>
      <div class="flex min-w-0 flex-col gap-1.5">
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
    </div>
  </div>
</template>
