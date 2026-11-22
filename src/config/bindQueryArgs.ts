import { computed, type ComputedRef } from 'vue';
import { hashKey, type QueryKey } from '@tanstack/vue-query';

/**
 * Wiąże argumenty `queryFn` z kluczem, z którego pochodzą.
 *
 * `queryFn: () => fetch(toValue(id))` czyta argumenty w chwili wywołania, a nie w chwili zbudowania klucza.
 * Gdy kilka komponentów współdzieli klucz, a jeden z nich zmieni parametr (np. okno półki po zapisie
 * zeruje `bookId`), odświeżenie po `invalidateQueries` pobiera dane dla nowej wartości i zapisuje je
 * pod starym kluczem. Tu argumenty są zapamiętywane razem z kluczem, więc `queryFn` dostaje dokładnie te,
 * z których klucz powstał. Klucz liczony jest jak dotąd, więc prefiksy do unieważniania się nie zmieniają.
 *
 * @example
 * const { queryKey, argsFor } = bindQueryArgs(
 *   () => libraryKeys.books.detail(toValue(bookId)),
 *   () => [toValue(bookId)] as const
 * );
 * return useQuery({ queryKey, queryFn: ({ queryKey }) => fetchBook(...argsFor(queryKey)) });
 */
export function bindQueryArgs<TKey extends QueryKey, TArgs extends readonly unknown[]>(
  key: () => TKey,
  args: () => TArgs
): { queryKey: ComputedRef<TKey>; argsFor: (queryKey: QueryKey) => TArgs } {
  const argsByKey = new Map<string, TArgs>();

  const queryKey = computed(() => {
    const value = key();
    argsByKey.set(hashKey(value), args());
    return value;
  });

  function argsFor(currentKey: QueryKey): TArgs {
    return argsByKey.get(hashKey(currentKey)) ?? args();
  }

  return { queryKey, argsFor };
}
