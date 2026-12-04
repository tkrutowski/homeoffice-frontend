import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import {
  fetchBookStatistics,
  fetchBookstoreStatistics,
  fetchUserbook,
  fetchUserbooksByBookId,
  fetchUserbooksByBookstore,
  fetchUserbooksByStatus,
  fetchUserbooksByStatusAndYear,
  searchUserbooks,
} from '@/features/library/shelf/api/userbooksApi';
import { libraryKeys } from '@/features/library/_shared/queryKeys';
import type { ReadingStatus } from '@/features/library/shelf/types';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useUserbooksByStatusQuery(status: MaybeRefOrGetter<ReadingStatus>) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.shelf.byStatus(toValue(status)),
    () => [toValue(status)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchUserbooksByStatus(...argsFor(queryKey)),
  });
}

export function useUserbooksByStatusAndYearQuery(
  status: MaybeRefOrGetter<ReadingStatus>,
  year: MaybeRefOrGetter<number>,
  enabled: MaybeRefOrGetter<boolean> = true
) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.shelf.byStatusAndYear(toValue(status), toValue(year)),
    () => [toValue(status), toValue(year)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchUserbooksByStatusAndYear(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled)),
  });
}

export function useUserbookQuery(userbookId: MaybeRefOrGetter<number>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.shelf.detail(toValue(userbookId)),
    () => [toValue(userbookId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchUserbook(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(userbookId) > 0),
  });
}

export function useUserbooksByBookIdQuery(bookId: MaybeRefOrGetter<number>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.shelf.byBookId(toValue(bookId)),
    () => [toValue(bookId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchUserbooksByBookId(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(bookId) > 0),
  });
}

export function useUserbooksByBookstoreQuery(bookstoreId: MaybeRefOrGetter<number>) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.shelf.byBookstore(toValue(bookstoreId)),
    () => [toValue(bookstoreId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchUserbooksByBookstore(...argsFor(queryKey)),
    enabled: computed(() => toValue(bookstoreId) > 0),
  });
}

export function useUserbooksSearchQuery(query: MaybeRefOrGetter<string>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.shelf.search(toValue(query)),
    () => [toValue(query)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => searchUserbooks(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(query).trim().length > 0),
  });
}

export function useBookStatisticsQuery() {
  return useQuery({
    queryKey: libraryKeys.shelf.statistics(),
    queryFn: fetchBookStatistics,
  });
}

export function useBookstoreStatisticsQuery() {
  return useQuery({
    queryKey: libraryKeys.shelf.bookstoreStatistics(),
    queryFn: fetchBookstoreStatistics,
  });
}
