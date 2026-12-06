import { computed, ref, watch } from 'vue';
import moment from 'moment';
import { useUsersStore } from '@/stores/users';
import {
  signedTransactionAmount,
  useBankTransactionFilters,
} from '@/features/finance/transactions/useBankTransactionFilters';
import { fetchPurchasesSumBetween } from '@/features/finance/purchases/api/purchasesApi';
import { useTransactionsBetweenQuery } from '@/features/finance/transactions/queries/useTransactionsQueries';
import { groupTransactionsByDay } from '@/features/finance/transactions/transactionDashboardAggregation';

const monthFormat = new Intl.DateTimeFormat('pl-PL', { month: 'long', year: 'numeric' });

/** Lista transakcji jednego miesiąca: zapytanie, filtry, dni, suma zakupów kartami. */
export function useBankTransactionsView() {
  const usersStore = useUsersStore();

  const selectedMonth = ref(moment().startOf('month').toDate());
  const purchasesCardSum = ref(0);
  const loadingPurchasesSum = ref(false);

  const dateFrom = computed(() => moment(selectedMonth.value).startOf('month').format('YYYY-MM-DD'));
  const dateTo = computed(() => moment(selectedMonth.value).endOf('month').format('YYYY-MM-DD'));

  const transactionsQuery = useTransactionsBetweenQuery(dateFrom, dateTo);
  const rawMonthTransactions = computed(() => transactionsQuery.data.value ?? []);
  const loadingTransactions = computed(() => transactionsQuery.isPending.value);

  const filters = useBankTransactionFilters(rawMonthTransactions);

  const monthLabel = computed(() => {
    const label = monthFormat.format(selectedMonth.value);
    return label.charAt(0).toUpperCase() + label.slice(1);
  });

  const days = computed(() =>
    groupTransactionsByDay(filters.filteredTransactions.value, t =>
      signedTransactionAmount(t, filters.categories.value)
    )
  );

  async function loadPurchasesSum() {
    loadingPurchasesSum.value = true;
    try {
      const userIds = filters.selectedUserIds.value;
      purchasesCardSum.value = await fetchPurchasesSumBetween(
        dateFrom.value,
        dateTo.value,
        filters.isAdmin.value && (userIds.length === 0 || userIds.length === usersStore.userNames.length)
          ? undefined
          : userIds
      );
    } catch {
      purchasesCardSum.value = 0;
    } finally {
      loadingPurchasesSum.value = false;
    }
  }

  function shiftMonth(delta: number) {
    selectedMonth.value = moment(selectedMonth.value).add(delta, 'month').startOf('month').toDate();
  }

  function setMonthFromDate(d: Date) {
    selectedMonth.value = moment(d).startOf('month').toDate();
  }

  watch([selectedMonth, filters.selectedUserIds], () => void loadPurchasesSum(), { deep: true });

  return {
    ...filters,
    filters,
    selectedMonth,
    monthLabel,
    days,
    loadingTransactions,
    purchasesCardSum,
    loadingPurchasesSum,
    loadPurchasesSum,
    prevMonth: () => shiftMonth(-1),
    nextMonth: () => shiftMonth(1),
    setMonthFromDate,
  };
}
