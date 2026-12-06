import { computed, ref, watch } from 'vue';
import moment from 'moment';
import {
  getTransactionCategoryType,
  parseTransactionAmount,
  signedTransactionAmount,
  useBankTransactionFilters,
} from '@/features/finance/transactions/useBankTransactionFilters';
import type { TransactionCategoryType } from '@/features/finance/transactions/types';
import type {
  CategoryBreakdownItem,
  ChartGranularity,
  FlowBucketData,
  PeriodMode,
} from '@/features/finance/transactions/dashboardTypes';
import { TRANSACTION_CATEGORY_DEFAULT_COLOR } from '@/config/transactionCategoryColors';
import { UtilsService } from '@/service/UtilsService';
import { useFirmsStore } from '@/stores/firms';
import {
  bucketKey,
  bucketLabel,
  enumerateBuckets,
  filterTransactionsByCategory,
  groupTransactionsByDay,
} from '@/features/finance/transactions/transactionDashboardAggregation';
import { useTransactionsBetweenQuery } from '@/features/finance/transactions/queries/useTransactionsQueries';
import { resolveTransactionCategory } from '@/features/finance/transactions/transactionEnrichment';

const DEFAULT_GRANULARITY: Record<Exclude<PeriodMode, 'custom'>, ChartGranularity> = {
  month: 'day',
  quarter: 'week',
  year: 'month',
};

const monthFormat = new Intl.DateTimeFormat('pl-PL', { month: 'long', year: 'numeric' });
const shortMonthFormat = new Intl.DateTimeFormat('pl-PL', { month: 'short', year: 'numeric' });
const dayFormat = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' });

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Analiza transakcji: okres (miesiąc / 3 miesiące do wybranego miesiąca / rok / własny zakres), filtry,
 * przychody i wydatki w czasie (z bilansem narastająco), podział na kategorie i szczegóły wybranej kategorii.
 * Wszystko liczone w przeglądarce z `GET /bank-transaction/between`.
 */
export function useBankTransactionsDashboard() {
  const firmStore = useFirmsStore();

  const periodMode = ref<PeriodMode>('month');
  const anchorDate = ref(moment().startOf('month').toDate());
  const customRange = ref<[Date, Date]>([moment().startOf('month').toDate(), moment().endOf('day').toDate()]);
  const chartGranularity = ref<ChartGranularity>('day');

  const dateFrom = computed(() => {
    const anchor = moment(anchorDate.value);
    if (periodMode.value === 'month') return anchor.startOf('month').format('YYYY-MM-DD');
    if (periodMode.value === 'quarter') return anchor.subtract(2, 'month').startOf('month').format('YYYY-MM-DD');
    if (periodMode.value === 'year') return anchor.startOf('year').format('YYYY-MM-DD');
    return moment(customRange.value[0]).format('YYYY-MM-DD');
  });

  const dateTo = computed(() => {
    const anchor = moment(anchorDate.value);
    if (periodMode.value === 'year') return anchor.endOf('year').format('YYYY-MM-DD');
    if (periodMode.value === 'custom') return moment(customRange.value[1]).format('YYYY-MM-DD');
    return anchor.endOf('month').format('YYYY-MM-DD');
  });

  const transactionsQuery = useTransactionsBetweenQuery(dateFrom, dateTo);
  const rawTransactions = computed(() => transactionsQuery.data.value ?? []);
  const loadingTransactions = computed(() => transactionsQuery.isPending.value);

  const filters = useBankTransactionFilters(rawTransactions);
  const categories = filters.categories;

  const periodLabel = computed(() => {
    const anchor = anchorDate.value;
    if (periodMode.value === 'month') return capitalize(monthFormat.format(anchor));
    if (periodMode.value === 'year') return `Rok ${moment(anchor).year()}`;
    if (periodMode.value === 'quarter') {
      const from = moment(anchor).subtract(2, 'month').toDate();
      return `${shortMonthFormat.format(from)} – ${shortMonthFormat.format(anchor)}`;
    }
    return `${dayFormat.format(customRange.value[0])} – ${dayFormat.format(customRange.value[1])}`;
  });

  /** Liczba miesięcy okresu (do średniej miesięcznej). */
  const monthsInPeriod = computed(() => {
    if (periodMode.value === 'month') return 1;
    if (periodMode.value === 'quarter') return 3;
    if (periodMode.value === 'year') return 12;
    const days = moment(dateTo.value).diff(moment(dateFrom.value), 'days') + 1;
    return Math.max(1, days / 30.4);
  });

  const savingsPercent = computed(() =>
    filters.summaryIncome.value > 0
      ? Math.round((filters.summaryNetChange.value / filters.summaryIncome.value) * 100)
      : null
  );

  // --- Wykres: przychody i wydatki w czasie + bilans narastająco ---

  const flowChartData = computed<FlowBucketData>(() => {
    const granularity = chartGranularity.value;
    const keys = enumerateBuckets(dateFrom.value, dateTo.value, granularity);
    const income = new Map<string, number>(keys.map(k => [k, 0]));
    const expenses = new Map<string, number>(keys.map(k => [k, 0]));
    for (const t of filters.filteredTransactions.value) {
      const key = bucketKey(t.transactionDate, granularity);
      if (!income.has(key)) continue;
      const amount = parseTransactionAmount(t.amount);
      const type = getTransactionCategoryType(t, categories.value);
      if (type === 'INCOME') income.set(key, income.get(key)! + amount);
      else if (type === 'EXPENSE') expenses.set(key, expenses.get(key)! + amount);
    }
    let running = 0;
    const cumulative = keys.map(k => (running += income.get(k)! - expenses.get(k)!));
    return {
      labels: keys.map(k => bucketLabel(k, granularity)),
      income: keys.map(k => income.get(k)!),
      expenses: keys.map(k => expenses.get(k)!),
      cumulative,
    };
  });

  // --- Kategorie ---

  const breakdownType = ref<TransactionCategoryType>('EXPENSE');

  function buildCategoryBreakdown(type: TransactionCategoryType): CategoryBreakdownItem[] {
    const map = new Map<string, CategoryBreakdownItem>();
    for (const t of filters.filteredTransactions.value) {
      if (getTransactionCategoryType(t, categories.value) !== type) continue;
      const cat = resolveTransactionCategory(t.transactionCategory, categories.value);
      const key = cat ? String(cat.id) : '__none__';
      const amount = parseTransactionAmount(t.amount);
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        existing.total += amount;
      } else {
        map.set(key, {
          categoryId: cat?.id ?? null,
          categoryName: cat?.name ?? 'Bez kategorii',
          count: 1,
          total: amount,
          color: UtilsService.normalizeHexColor(cat?.color) ?? TRANSACTION_CATEGORY_DEFAULT_COLOR,
          icon: cat?.icon,
        });
      }
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }

  const expenseBreakdown = computed(() => buildCategoryBreakdown('EXPENSE'));
  const incomeBreakdown = computed(() => buildCategoryBreakdown('INCOME'));
  const breakdown = computed(() =>
    breakdownType.value === 'EXPENSE' ? expenseBreakdown.value : incomeBreakdown.value
  );
  const breakdownTotal = computed(() => breakdown.value.reduce((s, c) => s + c.total, 0));

  // --- Szczegóły wybranej kategorii (pod wykresami) ---

  /** `undefined` = nic nie wybrano, `null` = „Bez kategorii”. */
  const selectedCategoryId = ref<number | null | undefined>(undefined);

  const selectedCategory = computed(() =>
    selectedCategoryId.value === undefined
      ? null
      : (breakdown.value.find(c => c.categoryId === selectedCategoryId.value) ?? null)
  );

  const selectedTransactions = computed(() => {
    if (!selectedCategory.value) return [];
    return filterTransactionsByCategory(filters.filteredTransactions.value, selectedCategory.value.categoryId).filter(
      t => getTransactionCategoryType(t, categories.value) === breakdownType.value
    );
  });

  const selectedBuckets = computed(() => {
    const granularity = chartGranularity.value;
    const keys = enumerateBuckets(dateFrom.value, dateTo.value, granularity);
    const sums = new Map<string, number>(keys.map(k => [k, 0]));
    for (const t of selectedTransactions.value) {
      const key = bucketKey(t.transactionDate, granularity);
      if (sums.has(key)) sums.set(key, sums.get(key)! + parseTransactionAmount(t.amount));
    }
    return { labels: keys.map(k => bucketLabel(k, granularity)), amounts: keys.map(k => sums.get(k)!) };
  });

  const selectedTopFirms = computed(() => {
    const map = new Map<number, number>();
    for (const t of selectedTransactions.value) {
      map.set(t.idFirm, (map.get(t.idFirm) ?? 0) + parseTransactionAmount(t.amount));
    }
    const total = selectedCategory.value?.total ?? 0;
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([idFirm, sum]) => ({
        name: firmStore.getFirm(idFirm)?.name ?? 'Brak firmy',
        sum,
        percent: total > 0 ? Math.round((sum / total) * 100) : 0,
      }));
  });

  const selectedDays = computed(() =>
    groupTransactionsByDay(selectedTransactions.value, t => signedTransactionAmount(t, categories.value))
  );

  function selectCategory(categoryId: number | null) {
    selectedCategoryId.value = selectedCategoryId.value === categoryId ? undefined : categoryId;
  }

  // --- Okres ---

  function shiftPeriod(direction: 1 | -1) {
    const anchor = moment(anchorDate.value);
    if (periodMode.value === 'month') anchorDate.value = anchor.add(direction, 'month').toDate();
    else if (periodMode.value === 'quarter') anchorDate.value = anchor.add(direction * 3, 'month').toDate();
    else if (periodMode.value === 'year') anchorDate.value = anchor.add(direction, 'year').toDate();
    else {
      const [from, to] = customRange.value;
      const days = moment(to).diff(moment(from), 'days') + 1;
      customRange.value = [
        moment(from)
          .add(direction * days, 'days')
          .toDate(),
        moment(to)
          .add(direction * days, 'days')
          .toDate(),
      ];
    }
  }

  function setCustomRange(dates: (Date | null)[] | null | undefined) {
    if (dates?.[0] && dates[1]) customRange.value = [dates[0], dates[1]];
  }

  watch(periodMode, mode => {
    if (mode !== 'custom') chartGranularity.value = DEFAULT_GRANULARITY[mode];
    else chartGranularity.value = moment(dateTo.value).diff(moment(dateFrom.value), 'days') > 62 ? 'month' : 'day';
  });

  watch(breakdownType, () => (selectedCategoryId.value = undefined));

  return {
    ...filters,
    filters,
    periodMode,
    anchorDate,
    customRange,
    chartGranularity,
    dateFrom,
    dateTo,
    periodLabel,
    monthsInPeriod,
    savingsPercent,
    loadingTransactions,
    flowChartData,
    breakdownType,
    breakdown,
    breakdownTotal,
    expenseBreakdown,
    selectedCategory,
    selectedTransactions,
    selectedBuckets,
    selectedTopFirms,
    selectedDays,
    selectCategory,
    prevPeriod: () => shiftPeriod(-1),
    nextPeriod: () => shiftPeriod(1),
    setCustomRange,
  };
}
