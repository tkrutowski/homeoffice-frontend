import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import {
  fetchTransactionCategories,
  fetchTransactionLabels,
  fetchTransactionsBetween,
} from '@/features/finance/transactions/api/transactionsApi';
import { fetchCsvImportJob } from '@/features/finance/transactions/api/csvImportApi';
import { financeKeys } from '@/features/finance/_shared/queryKeys';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useTransactionCategoriesQuery() {
  return useQuery({
    queryKey: financeKeys.transactions.categories(),
    queryFn: fetchTransactionCategories,
  });
}

export function useTransactionLabelsQuery() {
  return useQuery({
    queryKey: financeKeys.transactions.labels(),
    queryFn: fetchTransactionLabels,
  });
}

export function useTransactionsBetweenQuery(
  dateFrom: MaybeRefOrGetter<string>,
  dateTo: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean> = true
) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.transactions.between(toValue(dateFrom), toValue(dateTo)),
    () => [toValue(dateFrom), toValue(dateTo)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchTransactionsBetween(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled)),
  });
}

export function useCsvImportJobQuery(jobId: MaybeRefOrGetter<string | null>) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.csvImport.job(toValue(jobId) ?? ''),
    () => [toValue(jobId)!] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchCsvImportJob(...argsFor(queryKey)),
    enabled: computed(() => !!toValue(jobId)),
    refetchInterval: query => (query.state.data?.status === 'pending' ? 3000 : false),
  });
}
