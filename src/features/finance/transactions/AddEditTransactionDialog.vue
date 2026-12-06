<script setup lang="ts">
  /**
   * Okno nowej / edytowanej transakcji: rodzaj Wydatek / Przychód (zawęża kategorie), kwota, data („Dziś” /
   * „Wczoraj”), firma (podpowiedzi + „＋ Dodaj firmę „…””), kategoria jako pigułki - najczęstsze dla wybranej firmy
   * (liczone z transakcji już pobranych do cache) i „Więcej…” z pełną listą, notatka, etykiety, „Dodaj kolejną”.
   */
  import { computed, ref, watch } from 'vue';
  import moment from 'moment';
  import { useToast } from 'primevue/usetoast';
  import { useQueryClient } from '@tanstack/vue-query';
  import { useFirmsStore } from '@/stores/firms';
  import { useUsersStore } from '@/stores/users';
  import { useMediaQuery } from '@/composables/useMediaQuery';
  import type {
    BankTransaction,
    BankTransactionCreatePayload,
    TransactionCategoryCreatePayload,
    TransactionCategoryDto,
    TransactionCategoryType,
  } from '@/features/finance/transactions/types';
  import type { Firm } from '@/types/Firm';
  import { ptDatePickerField } from '@/config/formFieldPt';
  import { getCategoryDisplay } from '@/config/transactionCategoryIcons';
  import QuickAddTransactionDialogs from '@/features/finance/transactions/QuickAddTransactionDialogs.vue';
  import NamedEntityAutoComplete from '@/features/finance/_shared/NamedEntityAutoComplete.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { financeKeys } from '@/features/finance/_shared/queryKeys';
  import {
    useTransactionCategoriesQuery,
    useTransactionLabelsQuery,
  } from '@/features/finance/transactions/queries/useTransactionsQueries';
  import {
    useCreateTransactionMutation,
    useUpdateTransactionMutation,
  } from '@/features/finance/transactions/queries/useTransactionsMutations';
  import { resolveTransactionCategory } from '@/features/finance/transactions/transactionEnrichment';
  import { useQuickAddTransactionDictionaries } from '@/features/finance/transactions/useQuickAddTransactionDictionaries';

  const props = defineProps<{
    visible: boolean;
    editTransaction?: BankTransaction | null;
  }>();

  const emit = defineEmits<{
    'update:visible': [value: boolean];
    saved: [];
  }>();

  const PILL_COUNT = 6;
  const KEEP_OPEN_KEY = 'transactionFormAddAnother';
  const RECENT_LABELS_KEY = 'recentTransactionLabels';

  const firmStore = useFirmsStore();
  const usersStore = useUsersStore();
  const toast = useToast();
  const queryClient = useQueryClient();
  const isMd = useMediaQuery('(min-width: 768px)');
  const categoriesQuery = useTransactionCategoriesQuery();
  const labelsQuery = useTransactionLabelsQuery();
  const createMutation = useCreateTransactionMutation();
  const updateMutation = useUpdateTransactionMutation();
  const { showNewFirmModal, showNewCategoryModal, showNewLabelModal, createFirm, createCategory, createLabel } =
    useQuickAddTransactionDictionaries();

  const categories = computed(() => categoriesQuery.data.value ?? []);

  const flow = ref<TransactionCategoryType>('EXPENSE');
  const amount = ref<number | null>(null);
  const transactionDate = ref<Date>(new Date());
  const selectedFirm = ref<Firm | null>(null);
  const selectedCategory = ref<TransactionCategoryDto | null>(null);
  const description = ref('');
  const selectedLabelIds = ref<number[]>([]);
  const keepOpen = ref(localStorage.getItem(KEEP_OPEN_KEY) === 'true');
  const submitted = ref(false);
  const saving = ref(false);
  const newFirmName = ref('');

  const isEdit = computed(() => !!props.editTransaction?.id);
  const title = computed(() => (isEdit.value ? 'Edytuj transakcję' : 'Nowa transakcja'));

  watch(keepOpen, v => localStorage.setItem(KEEP_OPEN_KEY, String(v)));

  // --- Etykiety: ostatnio używane na początku ---

  function recentLabelIds(): number[] {
    try {
      return JSON.parse(localStorage.getItem(RECENT_LABELS_KEY) ?? '[]');
    } catch {
      return [];
    }
  }

  const labelOptions = computed(() => {
    const all = labelsQuery.data.value ?? [];
    const recent = recentLabelIds();
    return [
      ...recent.map(id => all.find(l => l.id === id)).filter((l): l is NonNullable<typeof l> => !!l),
      ...all.filter(l => !recent.includes(l.id)).sort((a, b) => a.name.localeCompare(b.name, 'pl')),
    ];
  });

  // --- Kategorie: rodzaj + najczęstsze dla firmy ---

  const typeCategories = computed(() =>
    categories.value
      .filter(c => (c.type ?? 'EXPENSE') === flow.value)
      .sort((a, b) => a.name.localeCompare(b.name, 'pl'))
  );

  /** Transakcje z cache (wszystkie pobrane okresy), bez powtórzeń. */
  function cachedTransactions(): BankTransaction[] {
    const byId = new Map<number, BankTransaction>();
    for (const [, data] of queryClient.getQueriesData<unknown>({ queryKey: financeKeys.transactions.all() })) {
      if (!Array.isArray(data)) continue;
      for (const item of data as BankTransaction[]) {
        if (item && typeof item === 'object' && 'transactionDate' in item) byId.set(item.id, item);
      }
    }
    return [...byId.values()];
  }

  const cacheVersion = ref(0);

  const frequentForFirm = computed(() => {
    void cacheVersion.value;
    const firmId = selectedFirm.value?.id ?? null;
    const counts = new Map<number, number>();
    const overall = new Map<number, number>();
    for (const t of cachedTransactions()) {
      const id = t.transactionCategory?.id;
      if (id === undefined) continue;
      overall.set(id, (overall.get(id) ?? 0) + 1);
      if (firmId !== null && t.idFirm === firmId) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return { firmIds: rank(counts), overallIds: rank(overall) };
  });

  function rank(map: Map<number, number>) {
    return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  }

  const firmHasHistory = computed(() =>
    frequentForFirm.value.firmIds.some(id => typeCategories.value.some(c => c.id === id))
  );

  /** Pigułki: najpierw najczęstsze dla firmy, potem najczęstsze w ogóle, potem alfabetycznie; wybrana zawsze widoczna. */
  const pillCategories = computed(() => {
    const ordered: TransactionCategoryDto[] = [];
    const add = (c: TransactionCategoryDto | undefined) => {
      if (c && !ordered.some(o => o.id === c.id)) ordered.push(c);
    };
    const byId = (id: number) => typeCategories.value.find(c => c.id === id);
    frequentForFirm.value.firmIds.forEach(id => add(byId(id)));
    frequentForFirm.value.overallIds.forEach(id => add(byId(id)));
    typeCategories.value.forEach(add);
    const pills = ordered.slice(0, PILL_COUNT);
    const selected = selectedCategory.value;
    if (selected && (selected.type ?? 'EXPENSE') === flow.value && !pills.some(p => p.id === selected.id)) {
      pills.push(selected);
    }
    return pills;
  });

  const moreCategoryId = computed({
    get: () => selectedCategory.value?.id ?? null,
    set: (id: number | null) => {
      selectedCategory.value = typeCategories.value.find(c => c.id === id) ?? null;
    },
  });

  function setFlow(value: TransactionCategoryType) {
    flow.value = value;
    if (selectedCategory.value && (selectedCategory.value.type ?? 'EXPENSE') !== value) selectedCategory.value = null;
  }

  // --- Formularz ---

  function resetForm(keepContext = false) {
    amount.value = null;
    description.value = '';
    submitted.value = false;
    if (!keepContext) {
      flow.value = 'EXPENSE';
      transactionDate.value = new Date();
      selectedFirm.value = null;
      selectedCategory.value = null;
      selectedLabelIds.value = [];
    }
  }

  function fillFromTransaction(t: BankTransaction) {
    const category = t.transactionCategory ? resolveTransactionCategory(t.transactionCategory, categories.value) : null;
    selectedCategory.value = category;
    flow.value = category?.type ?? UtilsService.inferCategoryTypeFromTransactionType(t.transactionType) ?? 'EXPENSE';
    selectedLabelIds.value = (t.transactionLabel ?? []).map(l => l.id);
    selectedFirm.value = firmStore.getFirm(t.idFirm) ?? null;
    transactionDate.value = t.transactionDate ? moment(t.transactionDate).toDate() : new Date();
    description.value = t.description ?? '';
    amount.value = Math.abs(Number(t.amount));
    submitted.value = false;
  }

  watch(
    () => props.visible,
    v => {
      if (!v) return;
      if (firmStore.firms.length === 0) void firmStore.getFirmsFromDb();
      cacheVersion.value++;
      if (props.editTransaction) fillFromTransaction(props.editTransaction);
      else resetForm();
    },
    { immediate: true }
  );

  watch(
    () => props.editTransaction,
    t => {
      if (props.visible && t) fillFromTransaction(t);
    }
  );

  const isToday = computed(() => moment(transactionDate.value).isSame(moment(), 'day'));
  const isYesterday = computed(() => moment(transactionDate.value).isSame(moment().subtract(1, 'day'), 'day'));

  function setDaysAgo(days: number) {
    transactionDate.value = moment().subtract(days, 'day').toDate();
  }

  const errors = computed(() => ({
    amount: amount.value === null || amount.value <= 0,
    firm: !selectedFirm.value,
    category: !selectedCategory.value,
  }));
  const showError = (key: keyof typeof errors.value) => submitted.value && errors.value[key];

  function close() {
    emit('update:visible', false);
  }

  function openAddFirm(text: string) {
    newFirmName.value = text;
    showNewFirmModal.value = true;
  }

  async function onNewFirm(firm: Firm) {
    showNewFirmModal.value = false;
    const created = await createFirm(firm);
    if (created) selectedFirm.value = created;
  }

  async function onNewCategory(payload: TransactionCategoryCreatePayload) {
    showNewCategoryModal.value = false;
    const created = await createCategory(payload);
    if (created) {
      flow.value = created.type ?? 'EXPENSE';
      selectedCategory.value = created;
    }
  }

  async function onNewLabel(name: string) {
    showNewLabelModal.value = false;
    const created = await createLabel(name);
    if (created && !selectedLabelIds.value.includes(created.id)) {
      selectedLabelIds.value = [...selectedLabelIds.value, created.id];
    }
  }

  async function save() {
    submitted.value = true;
    if (Object.values(errors.value).some(Boolean)) return;

    const labels = labelOptions.value.filter(l => selectedLabelIds.value.includes(l.id));
    const payload: BankTransactionCreatePayload = {
      idFirm: selectedFirm.value!.id,
      idUser: props.editTransaction?.idUser ?? usersStore.loggedUserName?.id,
      purchaseId: props.editTransaction?.purchaseId ?? null,
      description: description.value,
      transactionDate: moment(transactionDate.value).format('YYYY-MM-DD'),
      amount: String(amount.value),
      transactionCategory: selectedCategory.value!,
      transactionLabel: labels,
    };

    saving.value = true;
    try {
      if (isEdit.value && props.editTransaction) {
        await updateMutation.mutateAsync({ ...payload, id: props.editTransaction.id });
        toast.add({ severity: 'success', summary: 'Zapisano', detail: 'Transakcja zaktualizowana.', life: 3000 });
      } else {
        await createMutation.mutateAsync(payload);
        toast.add({ severity: 'success', summary: 'Dodano', detail: 'Transakcja dodana.', life: 3000 });
      }
      const recent = [...selectedLabelIds.value, ...recentLabelIds()];
      localStorage.setItem(RECENT_LABELS_KEY, JSON.stringify([...new Set(recent)].slice(0, 10)));
      emit('saved');
      if (keepOpen.value && !isEdit.value) {
        resetForm(true);
        cacheVersion.value++;
      } else {
        close();
      }
    } catch {
      toast.add({ severity: 'error', summary: 'Błąd', detail: 'Nie udało się zapisać transakcji.', life: 4000 });
    } finally {
      saving.value = false;
    }
  }

  const labelClass = 'text-sm font-semibold text-surface-700 dark:text-surface-300';
  const errorTextClass = 'text-xs text-red-600 dark:text-red-400';
  const pillClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary/10 font-semibold text-primary'
      : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300 dark:hover:border-surface-500';
  const flowClass = (value: TransactionCategoryType) =>
    flow.value === value
      ? `bg-surface-0 font-semibold shadow-sm dark:bg-surface-700 ${
          value === 'EXPENSE' ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
        }`
      : 'text-surface-600 hover:text-surface-900 dark:text-surface-400 dark:hover:text-surface-0';
</script>

<template>
  <QuickAddTransactionDialogs
    v-model:show-firm="showNewFirmModal"
    v-model:show-category="showNewCategoryModal"
    v-model:show-label="showNewLabelModal"
    :firm-name="newFirmName"
    :category-type="flow"
    @save-firm="onNewFirm"
    @save-category="onNewCategory"
    @save-label="onNewLabel"
  />

  <Dialog
    :visible="visible"
    modal
    :header="title"
    :position="isMd ? 'center' : 'bottom'"
    :draggable="false"
    class="w-[calc(100vw-1rem)] max-w-xl"
    :pt="{
      content: { class: 'flex flex-col gap-4' },
      footer: { class: 'border-t border-surface-200 pt-3 dark:border-surface-700' },
    }"
    @update:visible="emit('update:visible', $event)"
  >
    <div
      role="radiogroup"
      aria-label="Rodzaj"
      class="grid grid-cols-2 rounded-xl bg-surface-100 p-0.5 dark:bg-surface-800"
    >
      <button
        type="button"
        role="radio"
        :aria-checked="flow === 'EXPENSE'"
        class="rounded-lg py-2 text-sm transition-colors"
        :class="flowClass('EXPENSE')"
        @click="setFlow('EXPENSE')"
      >
        − Wydatek
      </button>
      <button
        type="button"
        role="radio"
        :aria-checked="flow === 'INCOME'"
        class="rounded-lg py-2 text-sm transition-colors"
        :class="flowClass('INCOME')"
        @click="setFlow('INCOME')"
      >
        + Przychód
      </button>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-[1.3fr_1fr]">
      <div class="flex flex-col gap-1.5">
        <label :class="labelClass" for="tx-amount">Kwota</label>
        <InputNumber
          v-model="amount"
          input-id="tx-amount"
          mode="currency"
          currency="PLN"
          locale="pl-PL"
          :min="0"
          :invalid="showError('amount')"
          fluid
          autofocus
          :pt="{ pcInputText: { root: { class: 'h-12 text-xl font-bold' } } }"
          @focus="UtilsService.selectText"
        />
        <small v-if="showError('amount')" :class="errorTextClass">Podaj kwotę większą od zera.</small>
      </div>
      <div class="flex flex-col gap-1.5">
        <label :class="labelClass" for="tx-date">Data</label>
        <DatePicker
          v-model="transactionDate"
          input-id="tx-date"
          date-format="dd.mm.yy"
          :pt="{ ...ptDatePickerField, pcInputText: { root: { class: 'h-12 w-full' } } }"
          fluid
        />
        <div class="flex gap-1.5">
          <button
            type="button"
            class="rounded-full border px-2.5 py-0.5 text-xs"
            :class="pillClass(isToday)"
            @click="setDaysAgo(0)"
          >
            Dziś
          </button>
          <button
            type="button"
            class="rounded-full border px-2.5 py-0.5 text-xs"
            :class="pillClass(isYesterday)"
            @click="setDaysAgo(1)"
          >
            Wczoraj
          </button>
        </div>
      </div>
    </div>

    <div class="flex flex-col gap-1.5">
      <label :class="labelClass" for="tx-firm">Firma</label>
      <NamedEntityAutoComplete
        v-model="selectedFirm"
        input-id="tx-firm"
        :options="firmStore.firms"
        add-label="firmę"
        placeholder="Wybierz albo wpisz firmę"
        :invalid="showError('firm')"
        :loading="firmStore.loadingFirms"
        @add="openAddFirm"
      />
      <small v-if="showError('firm')" :class="errorTextClass">Wybierz firmę.</small>
    </div>

    <div class="flex flex-col gap-1.5">
      <span :class="labelClass" id="tx-category-label">Kategoria</span>
      <div role="radiogroup" aria-labelledby="tx-category-label" class="flex flex-wrap gap-1.5">
        <button
          v-for="c in pillCategories"
          :key="c.id"
          type="button"
          role="radio"
          :aria-checked="selectedCategory?.id === c.id"
          class="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors"
          :class="pillClass(selectedCategory?.id === c.id)"
          @click="selectedCategory = c"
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
          class="min-h-9 w-40 rounded-full"
          :loading="categoriesQuery.isFetching.value"
          :pt="{ label: { class: 'py-1.5 text-sm' } }"
        >
          <template #value>Więcej…</template>
          <template #footer>
            <button
              type="button"
              class="flex w-full items-center gap-2 border-t border-surface-200 px-3 py-2.5 text-left text-sm font-semibold text-primary hover:bg-surface-100 dark:border-surface-700 dark:hover:bg-surface-800"
              @click="showNewCategoryModal = true"
            >
              <i class="pi pi-plus text-xs" aria-hidden="true" /> Nowa kategoria
            </button>
          </template>
        </Select>
      </div>
      <small v-if="showError('category')" :class="errorTextClass">Wybierz kategorię.</small>
      <small v-else-if="selectedFirm && firmHasHistory" class="text-xs text-surface-600 dark:text-surface-400">
        Najczęstsze kategorie dla „{{ selectedFirm.name }}” na początku
      </small>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div class="flex flex-col gap-1.5">
        <label :class="labelClass" for="tx-note">Notatka</label>
        <InputText id="tx-note" v-model="description" placeholder="opcjonalnie" class="h-11" />
      </div>
      <div class="flex flex-col gap-1.5">
        <label :class="labelClass" for="tx-labels">Etykiety</label>
        <MultiSelect
          v-model="selectedLabelIds"
          input-id="tx-labels"
          :options="labelOptions"
          option-label="name"
          option-value="id"
          placeholder="opcjonalnie"
          display="chip"
          filter
          filter-placeholder="Szukaj etykiety"
          :loading="labelsQuery.isFetching.value"
          class="min-h-11"
        >
          <template #footer>
            <button
              type="button"
              class="flex w-full items-center gap-2 border-t border-surface-200 px-3 py-2.5 text-left text-sm font-semibold text-primary hover:bg-surface-100 dark:border-surface-700 dark:hover:bg-surface-800"
              @click="showNewLabelModal = true"
            >
              <i class="pi pi-plus text-xs" aria-hidden="true" /> Nowa etykieta
            </button>
          </template>
        </MultiSelect>
      </div>
    </div>

    <template #footer>
      <div class="flex w-full flex-wrap items-center gap-3">
        <label v-if="!isEdit" class="flex items-center gap-2 text-sm text-surface-700 dark:text-surface-300">
          <Checkbox v-model="keepOpen" binary />
          Dodaj kolejną
        </label>
        <span class="flex-1" />
        <Button label="Anuluj" text severity="secondary" @click="close" />
        <Button :label="isEdit ? 'Zapisz' : 'Dodaj transakcję'" :loading="saving" @click="save" />
      </div>
    </template>
  </Dialog>
</template>
