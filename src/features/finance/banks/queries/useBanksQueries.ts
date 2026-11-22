import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { fetchBank, fetchBanks } from '@/features/finance/banks/api/banksApi';
import { financeKeys } from '@/features/finance/_shared/queryKeys';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useBanksListQuery() {
  return useQuery({
    queryKey: financeKeys.banks.list(),
    queryFn: fetchBanks,
  });
}

export function useBankQuery(bankId: MaybeRefOrGetter<number>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.banks.detail(toValue(bankId)),
    () => [toValue(bankId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchBank(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(bankId) > 0),
  });
}
