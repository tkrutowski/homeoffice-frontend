import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import type { PurchasePageParams } from '@/features/finance/_shared/queryKeys';
import { financeKeys } from '@/features/finance/_shared/queryKeys';
import {
  fetchPurchase,
  fetchPurchasesByYearAndUser,
  fetchPurchasesCurrent,
  fetchPurchasesPage,
  fetchPurchasesSumToPay,
} from '@/features/finance/purchases/api/purchasesApi';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function usePurchasesPageQuery(params: MaybeRefOrGetter<PurchasePageParams>) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.purchases.page(toValue(params)),
    () => [toValue(params)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchPurchasesPage(...argsFor(queryKey)),
  });
}

export function usePurchaseQuery(purchaseId: MaybeRefOrGetter<number>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.purchases.detail(toValue(purchaseId)),
    () => [toValue(purchaseId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchPurchase(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(purchaseId) > 0),
  });
}

export function usePurchasesCurrentQuery(userId: MaybeRefOrGetter<number | null>) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.purchases.current(toValue(userId)),
    () => [toValue(userId) as number] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchPurchasesCurrent(...argsFor(queryKey)),
    enabled: computed(() => Boolean(toValue(userId))),
  });
}

export function usePurchasesSumToPayQuery(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: financeKeys.purchases.sumToPay(),
    queryFn: fetchPurchasesSumToPay,
    enabled: computed(() => toValue(enabled)),
  });
}

export function usePurchasesByYearAndUserQuery(
  year: MaybeRefOrGetter<number>,
  userId: MaybeRefOrGetter<number | undefined> = undefined,
  enabled: MaybeRefOrGetter<boolean> = true
) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.purchases.byYearUser(toValue(year), toValue(userId)),
    () => [toValue(year), toValue(userId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchPurchasesByYearAndUser(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled)),
  });
}
