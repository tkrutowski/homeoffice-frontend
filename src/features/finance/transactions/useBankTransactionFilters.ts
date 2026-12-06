import { computed, ref, type Ref } from 'vue';
import { useUsersStore } from '@/stores/users';
import { useAuthorizationStore } from '@/stores/authorization';
import { useFirmsStore } from '@/stores/firms';
import type {
  BankTransaction,
  TransactionCategoryDto,
  TransactionCategoryType,
} from '@/features/finance/transactions/types';
import { UtilsService } from '@/service/UtilsService';
import {
  useTransactionCategoriesQuery,
  useTransactionLabelsQuery,
} from '@/features/finance/transactions/queries/useTransactionsQueries';
import { resolveTransactionCategory } from '@/features/finance/transactions/transactionEnrichment';

export type TransactionFlowFilter = 'ALL' | 'EXPENSE' | 'INCOME';

export const TRANSACTION_FLOW_FILTERS: { label: string; value: TransactionFlowFilter }[] = [
  { label: 'Wszystkie', value: 'ALL' },
  { label: 'Wydatki', value: 'EXPENSE' },
  { label: 'Przychody', value: 'INCOME' },
];

export function parseTransactionAmount(amount: string | number): number {
  return Math.abs(Number(amount));
}

export function getTransactionCategoryType(
  t: BankTransaction,
  categories: TransactionCategoryDto[]
): TransactionCategoryType | null {
  const category = resolveTransactionCategory(t.transactionCategory, categories);
  return category?.type ?? UtilsService.inferCategoryTypeFromTransactionType(t.transactionType);
}

/** Kwota ze znakiem: przychód dodatni, wydatek ujemny. */
export function signedTransactionAmount(t: BankTransaction, categories: TransactionCategoryDto[]): number {
  const amount = parseTransactionAmount(t.amount);
  return getTransactionCategoryType(t, categories) === 'INCOME' ? amount : -amount;
}

/**
 * Filtry Transakcji (Lista i Analiza). Pusta lista kategorii / etykiet / osób = bez filtra.
 * Osoby: domyślnie zalogowany; inne osoby może wybrać tylko administrator.
 */
export function useBankTransactionFilters(rawTransactions: Ref<BankTransaction[]>) {
  const categoriesQuery = useTransactionCategoriesQuery();
  const labelsQuery = useTransactionLabelsQuery();
  const usersStore = useUsersStore();
  const authStore = useAuthorizationStore();
  const firmStore = useFirmsStore();

  const categories = computed(() => categoriesQuery.data.value ?? []);
  const labels = computed(() => labelsQuery.data.value ?? []);

  const search = ref('');
  const flow = ref<TransactionFlowFilter>('ALL');
  const selectedCategoryIds = ref<number[]>([]);
  const selectedLabelIds = ref<number[]>([]);
  const selectedUserIds = ref<number[]>([]);
  const amountMin = ref<number | null>(null);
  const amountMax = ref<number | null>(null);

  const isAdmin = computed(() => authStore.hasAccessAdmin);

  const peopleOptions = computed(() => {
    if (isAdmin.value) return usersStore.userNames;
    const logged = usersStore.loggedUserName;
    return logged ? [logged] : [];
  });

  const defaultUserIds = computed(() => (usersStore.loggedUserName ? [usersStore.loggedUserName.id] : []));

  function initPeopleFilter() {
    selectedUserIds.value = [...defaultUserIds.value];
  }

  const peopleChanged = computed(() => {
    const a = [...selectedUserIds.value].sort();
    const b = [...defaultUserIds.value].sort();
    return a.length !== b.length || a.some((id, i) => id !== b[i]);
  });

  /** Liczba aktywnych filtrów (bez wyszukiwania). */
  const activeFilterCount = computed(
    () =>
      (flow.value !== 'ALL' ? 1 : 0) +
      (selectedCategoryIds.value.length > 0 ? 1 : 0) +
      (selectedLabelIds.value.length > 0 ? 1 : 0) +
      (amountMin.value !== null || amountMax.value !== null ? 1 : 0) +
      (isAdmin.value && peopleChanged.value ? 1 : 0)
  );

  function resetFilters() {
    search.value = '';
    flow.value = 'ALL';
    selectedCategoryIds.value = [];
    selectedLabelIds.value = [];
    amountMin.value = null;
    amountMax.value = null;
    initPeopleFilter();
  }

  /** Kategorie do wyboru w filtrze - przy wybranym rodzaju tylko ten rodzaj. */
  const categoryOptions = computed(() =>
    flow.value === 'ALL' ? categories.value : categories.value.filter(c => (c.type ?? 'EXPENSE') === flow.value)
  );

  const filteredTransactions = computed(() => {
    let list = rawTransactions.value;

    if (flow.value !== 'ALL') {
      list = list.filter(t => getTransactionCategoryType(t, categories.value) === flow.value);
    }

    const catIds = selectedCategoryIds.value;
    if (catIds.length > 0) {
      list = list.filter(t => t.transactionCategory && catIds.includes(t.transactionCategory.id));
    }

    const userIds = selectedUserIds.value;
    if (userIds.length > 0) {
      list = list.filter(t => userIds.includes(t.idUser));
    }

    const labelIds = selectedLabelIds.value;
    if (labelIds.length > 0) {
      list = list.filter(t => t.transactionLabel?.some(l => labelIds.includes(l.id)));
    }

    const text = search.value.trim().toLowerCase();
    if (text) {
      list = list.filter(
        t =>
          (t.description ?? '').toLowerCase().includes(text) ||
          (firmStore.getFirm(t.idFirm)?.name ?? '').toLowerCase().includes(text)
      );
    }

    const min = amountMin.value;
    const max = amountMax.value;
    if (min !== null || max !== null) {
      list = list.filter(t => {
        const a = parseTransactionAmount(t.amount);
        return (min === null || a >= min) && (max === null || a <= max);
      });
    }

    return list;
  });

  function sumOf(type: TransactionCategoryType) {
    return filteredTransactions.value
      .filter(t => getTransactionCategoryType(t, categories.value) === type)
      .reduce((s, t) => s + parseTransactionAmount(t.amount), 0);
  }

  const summaryIncome = computed(() => sumOf('INCOME'));
  const summaryExpenses = computed(() => sumOf('EXPENSE'));
  const summaryNetChange = computed(() => summaryIncome.value - summaryExpenses.value);

  return {
    categories,
    labels,
    categoryOptions,
    loadingCategories: computed(() => categoriesQuery.isFetching.value),
    loadingLabels: computed(() => labelsQuery.isFetching.value),
    search,
    flow,
    selectedCategoryIds,
    selectedLabelIds,
    selectedUserIds,
    amountMin,
    amountMax,
    isAdmin,
    peopleOptions,
    activeFilterCount,
    peopleChanged,
    filteredTransactions,
    summaryIncome,
    summaryExpenses,
    summaryNetChange,
    initPeopleFilter,
    resetFilters,
  };
}

export type BankTransactionFilters = ReturnType<typeof useBankTransactionFilters>;
