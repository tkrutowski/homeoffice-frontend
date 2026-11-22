import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { fetchLoanProposal, fetchLoanProposals } from '@/features/finance/loanProposals/api/loanProposalsApi';
import { financeKeys } from '@/features/finance/_shared/queryKeys';
import type { LoanProposalStatus } from '@/features/finance/loanProposals/types';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useLoanProposalsListQuery(
  status: MaybeRefOrGetter<LoanProposalStatus | undefined>,
  enabled: MaybeRefOrGetter<boolean> = true
) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.loanProposals.list(toValue(status)),
    () => [toValue(status)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchLoanProposals(...argsFor(queryKey)),
    refetchInterval: 60_000,
    enabled: computed(() => toValue(enabled)),
  });
}

export function useLoanProposalQuery(
  proposalId: MaybeRefOrGetter<number | null>,
  enabled: MaybeRefOrGetter<boolean> = true
) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.loanProposals.detail(toValue(proposalId) ?? 0),
    () => [toValue(proposalId) as number] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchLoanProposal(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && !!toValue(proposalId)),
  });
}
