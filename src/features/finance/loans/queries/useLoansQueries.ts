import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import {
  fetchLoan,
  fetchLoanFromPurchasesDraft,
  fetchLoansByYearAndStatusAndUser,
  fetchLoansPage,
} from '@/features/finance/loans/api/loansApi';
import { financeKeys, type LoanPageParams } from '@/features/finance/_shared/queryKeys';
import type { StatusType } from '@/types/StatusType';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useLoansPageQuery(params: MaybeRefOrGetter<LoanPageParams>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.loans.page(toValue(params)),
    () => [toValue(params)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchLoansPage(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled)),
  });
}

export function useLoanQuery(loanId: MaybeRefOrGetter<number>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.loans.detail(toValue(loanId)),
    () => [toValue(loanId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchLoan(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(loanId) > 0),
  });
}

export function useLoanFromPurchasesDraftQuery(
  purchaseIds: MaybeRefOrGetter<number[]>,
  enabled: MaybeRefOrGetter<boolean> = true
) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.loans.fromPurchasesDraft(toValue(purchaseIds)),
    () => [toValue(purchaseIds)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchLoanFromPurchasesDraft(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(purchaseIds).length > 0),
  });
}

export function useLoansByYearStatusUserQuery(
  year: MaybeRefOrGetter<number>,
  status: MaybeRefOrGetter<StatusType>,
  userId: MaybeRefOrGetter<number | undefined> = undefined,
  enabled: MaybeRefOrGetter<boolean> = true
) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.loans.byYearStatusUser(toValue(year), toValue(status), toValue(userId)),
    () => [toValue(year), toValue(status), toValue(userId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchLoansByYearAndStatusAndUser(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled)),
  });
}
