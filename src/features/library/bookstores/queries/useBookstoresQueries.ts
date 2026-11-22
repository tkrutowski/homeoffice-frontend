import { useQuery } from '@tanstack/vue-query';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { fetchBookstore, fetchBookstores } from '@/features/library/bookstores/api/bookstoresApi';
import { libraryKeys } from '@/features/library/_shared/queryKeys';
import type { Bookstore } from '@/features/library/bookstores/types';
import { bindQueryArgs } from '@/config/bindQueryArgs';

export function useBookstoresQuery() {
  return useQuery({
    queryKey: libraryKeys.bookstores.list(),
    queryFn: fetchBookstores,
  });
}

export function useBookstoreQuery(bookstoreId: MaybeRefOrGetter<number>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { queryKey, argsFor } = bindQueryArgs(
    () => libraryKeys.bookstores.detail(toValue(bookstoreId)),
    () => [toValue(bookstoreId)] as const
  );
  return useQuery({
    queryKey,
    queryFn: ({ queryKey }) => fetchBookstore(...argsFor(queryKey)),
    enabled: computed(() => toValue(enabled) && toValue(bookstoreId) > 0),
  });
}

export function findBookstore(bookstores: Bookstore[] | undefined, id: number): Bookstore | null {
  return bookstores?.find(bs => bs.id === id) ?? null;
}
