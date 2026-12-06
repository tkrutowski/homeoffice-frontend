import { computed, ref, type Ref } from 'vue';
import { useQueryClient } from '@tanstack/vue-query';
import { financeKeys } from '@/features/finance/_shared/queryKeys';
import { useTransactionCategoriesQuery } from '@/features/finance/transactions/queries/useTransactionsQueries';
import type {
  BankTransaction,
  TransactionCategoryDto,
  TransactionCategoryType,
  TransactionLabelDto,
} from '@/features/finance/transactions/types';

const RECENT_LABELS_KEY = 'recentTransactionLabels';

/** Id etykiet ostatnio użytych (okno transakcji, import CSV) - `localStorage.recentTransactionLabels`. */
export function readRecentLabelIds(): number[] {
  try {
    const value = JSON.parse(localStorage.getItem(RECENT_LABELS_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is number => typeof id === 'number') : [];
  } catch {
    return [];
  }
}

export function rememberRecentLabels(ids: number[]) {
  const merged = [...new Set([...ids, ...readRecentLabelIds()])].slice(0, 10);
  localStorage.setItem(RECENT_LABELS_KEY, JSON.stringify(merged));
}

/** Etykiety: ostatnio używane na początku, reszta alfabetycznie. */
export function sortLabelsByRecent(all: TransactionLabelDto[]): TransactionLabelDto[] {
  const recent = readRecentLabelIds();
  return [
    ...recent.map(id => all.find(l => l.id === id)).filter((l): l is TransactionLabelDto => !!l),
    ...all.filter(l => !recent.includes(l.id)).sort((a, b) => a.name.localeCompare(b.name, 'pl')),
  ];
}

const rank = (map: Map<number, number>) => [...map.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);

/**
 * Kategorie jako pigułki: tylko danego rodzaju (`flow`), najpierw najczęstsze dla firmy, potem najczęstsze w ogóle,
 * potem alfabetycznie; wybrana zawsze widoczna. Częstość liczona z transakcji w cache
 * (`getQueriesData(financeKeys.transactions.all())`) - `refresh()` przelicza po zmianie cache.
 */
export function useCategorySuggestions(
  flow: Ref<TransactionCategoryType>,
  firmId: Ref<number | null>,
  selected: Ref<TransactionCategoryDto | null>,
  count = 6
) {
  const queryClient = useQueryClient();
  const categoriesQuery = useTransactionCategoriesQuery();
  const categories = computed(() => categoriesQuery.data.value ?? []);
  const cacheVersion = ref(0);

  const typeCategories = computed(() =>
    categories.value
      .filter(c => (c.type ?? 'EXPENSE') === flow.value)
      .sort((a, b) => a.name.localeCompare(b.name, 'pl'))
  );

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

  const frequency = computed(() => {
    void cacheVersion.value;
    const firm = firmId.value;
    const forFirm = new Map<number, number>();
    const overall = new Map<number, number>();
    for (const t of cachedTransactions()) {
      const id = t.transactionCategory?.id;
      if (id === undefined) continue;
      overall.set(id, (overall.get(id) ?? 0) + 1);
      if (firm !== null && t.idFirm === firm) forFirm.set(id, (forFirm.get(id) ?? 0) + 1);
    }
    return { firmIds: rank(forFirm), overallIds: rank(overall) };
  });

  const firmHasHistory = computed(() =>
    frequency.value.firmIds.some(id => typeCategories.value.some(c => c.id === id))
  );

  const pillCategories = computed(() => {
    const ordered: TransactionCategoryDto[] = [];
    const add = (c: TransactionCategoryDto | undefined) => {
      if (c && !ordered.some(o => o.id === c.id)) ordered.push(c);
    };
    const byId = (id: number) => typeCategories.value.find(c => c.id === id);
    frequency.value.firmIds.forEach(id => add(byId(id)));
    frequency.value.overallIds.forEach(id => add(byId(id)));
    typeCategories.value.forEach(add);
    const pills = ordered.slice(0, count);
    const current = selected.value;
    if (current && (current.type ?? 'EXPENSE') === flow.value && !pills.some(p => p.id === current.id)) {
      pills.push(current);
    }
    return pills;
  });

  return {
    categories,
    typeCategories,
    pillCategories,
    firmHasHistory,
    loadingCategories: computed(() => categoriesQuery.isFetching.value),
    refresh: () => cacheVersion.value++,
  };
}
