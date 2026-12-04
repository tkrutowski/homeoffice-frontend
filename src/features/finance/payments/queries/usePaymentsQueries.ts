import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import type { PaymentStatus } from '@/features/finance/payments/types';
import { fetchPaymentsByStatusYear } from '@/features/finance/payments/api/paymentsApi';
import { financeKeys } from '@/features/finance/_shared/queryKeys';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function usePaymentsByStatusYearQuery(
  params: MaybeRefOrGetter<{ status: PaymentStatus; year: number }>,
  enabled: MaybeRefOrGetter<boolean> = true
) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.payments.byStatusYear(toValue(params).status, toValue(params).year),
    () => [toValue(params).status, toValue(params).year] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchPaymentsByStatusYear(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled)),
  });
}
