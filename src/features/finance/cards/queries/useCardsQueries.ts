import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { fetchCard, fetchCards, fetchCardsByUser } from '@/features/finance/cards/api/cardsApi';
import { financeKeys } from '@/features/finance/_shared/queryKeys';
import type { ActiveStatus } from '@/types/ActiveStatus';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useCardsListQuery(status: MaybeRefOrGetter<ActiveStatus> = 'ALL') {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.cards.list(toValue(status)),
    () => [toValue(status)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchCards(...argsFor(queryKey)),
  });
}

export function useCardsByUserQuery(
  userId: MaybeRefOrGetter<number>,
  status: MaybeRefOrGetter<ActiveStatus> = 'ALL',
  enabled: MaybeRefOrGetter<boolean> = true
) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.cards.byUser(toValue(userId), toValue(status)),
    () => [toValue(userId), toValue(status)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchCardsByUser(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(userId) > 0),
  });
}

export function useCardQuery(cardId: MaybeRefOrGetter<number>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => financeKeys.cards.detail(toValue(cardId)),
    () => [toValue(cardId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchCard(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(cardId) > 0),
  });
}
