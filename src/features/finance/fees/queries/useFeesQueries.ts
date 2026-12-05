import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import {
  fetchFee,
  fetchFeeFrequencyTypes,
  fetchFeesByYearAndStatusAndUser,
  fetchFeesPage,
} from '@/features/finance/fees/api/feesApi';
import { financeKeys, type FeePageParams } from '@/features/finance/_shared/queryKeys';
import type { StatusType } from '@/types/StatusType';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useFeesPageQuery(params: MaybeRefOrGetter<FeePageParams>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.fees.page(toValue(params)),
    () => [toValue(params)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchFeesPage(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled)),
  });
}

export function useFeeQuery(feeId: MaybeRefOrGetter<number>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.fees.detail(toValue(feeId)),
    () => [toValue(feeId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchFee(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(feeId) > 0),
  });
}

export function useFeeFrequencyTypesQuery() {
  return useQuery({
    queryKey: financeKeys.fees.frequency(),
    queryFn: fetchFeeFrequencyTypes,
  });
}

export function useFeesByYearStatusUserQuery(
  year: MaybeRefOrGetter<number>,
  status: MaybeRefOrGetter<StatusType>,
  userId: MaybeRefOrGetter<number | undefined> = undefined,
  enabled: MaybeRefOrGetter<boolean> = true
) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.fees.byYearStatusUser(toValue(year), toValue(status), toValue(userId)),
    () => [toValue(year), toValue(status), toValue(userId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchFeesByYearAndStatusAndUser(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled)),
  });
}
